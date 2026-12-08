import logging
import os
import time
import uuid
from typing import Any, Callable
from fastapi import FastAPI, Request, Response, status, Depends, HTTPException, UploadFile, File
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse, PlainTextResponse
from fastapi.middleware.cors import CORSMiddleware
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.exceptions import HTTPException as StarletteHTTPException
from pydantic import BaseModel, ConfigDict, Field, ValidationError

from app.config import get_settings, Settings
from app.services.llm.base import LLM_INVALID_OUTPUT, LLM_TIMEOUT, LLM_UNAVAILABLE
from app.services.llm.anthropic_client import AnthropicClient
from app.services.extraction import extract_requirements
from app.services.export_markdown import export_markdown
from app.services.export_pdf import export_pdf
from app.services.ingest import extract_file_content
from app.services.thread_parser import parse_thread_export
from app.services.feasibility.extraction import extract_feasibility_signals
from app.services.risk import compute_risk_analysis
from app.services.negotiate import generate_negotiation_variants
from app.services.diff import compute_diff
from app.services.baseline import lock_baseline, verify_baseline
from app.services.scope_classifier import classify_scope_drift
from app.services.change_order import generate_change_order
from app.services.intake import generate_intake_form, merge_intake_answers

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("brief_ready")

class RequestIDMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next: Callable) -> Response:
        request_id = request.headers.get("X-Request-ID", str(uuid.uuid4()))
        request.state.request_id = request_id
        
        start_time = time.time()
        response = await call_next(request)
        duration = time.time() - start_time
        
        response.headers["X-Request-ID"] = request_id
        
        client_ip = request.client.host if request.client else "unknown"
        logger.info(
            f"method={request.method} path={request.url.path} client_ip={client_ip} "
            f"status_code={response.status_code} duration_ms={round(duration * 1000, 2)} "
            f"request_id={request_id}"
        )
        return response

class InMemoryRateLimiter:
    def __init__(self, requests_per_minute: int = 60) -> None:
        self.requests_per_minute = requests_per_minute
        self.clients: dict[str, list[float]] = {}

    def __call__(self, request: Request) -> None:
        client_ip = request.client.host if request.client else "unknown"
        now = time.time()
        window = 60.0
        
        timestamps = self.clients.get(client_ip, [])
        timestamps = [t for t in timestamps if now - t < window]
        
        if len(timestamps) >= self.requests_per_minute:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Rate limit exceeded. Please try again later.",
            )
        
        timestamps.append(now)
        self.clients[client_ip] = timestamps

rate_limiter = InMemoryRateLimiter(requests_per_minute=60)

class AnalyzeRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    text: str | None = None
    thread: list[dict[str, Any]] | None = None
    privacy_mode: str = Field("off", pattern="^(off|redact|no_ai)$")
    output_language: str = Field("match_input", pattern="^(match_input|en|hi|te)$")

class ThreadParseRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    export_text: str = Field(..., min_length=1)

class ExportRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    brief: dict[str, str]
    items: list[dict[str, Any]]
    questions: list[dict[str, Any]]

class FeasibilityRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    text: str = Field(..., min_length=1)
    privacy_mode: str = Field("off", pattern="^(off|redact|no_ai)$")
    hourly_rate: float = 1000.0
    weekly_hours: float = 40.0
    currency: str = "INR"

class RiskRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    items: list[dict[str, Any]] = Field(default_factory=list)
    lexicon_items: list[dict[str, Any]] = Field(default_factory=list)
    contradictions: list[dict[str, Any]] = Field(default_factory=list)
    feasibility: dict[str, Any] | None = None

class NegotiateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    brief: dict[str, str] = Field(default_factory=dict)
    items: list[dict[str, Any]] = Field(default_factory=list)
    target: str = Field(..., min_length=1)
    tone: str = Field("friendly", pattern="^(friendly|firm|formal)$")
    output_language: str = Field("en", min_length=2)
    privacy_mode: str = Field("off", pattern="^(off|redact|no_ai)$")

class DiffRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    base: dict[str, Any] = Field(default_factory=dict)
    target: dict[str, Any] = Field(default_factory=dict)

class BaselineRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    items: list[dict[str, Any]] = Field(default_factory=list)

class BaselineVerifyRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    hash: str = Field(..., min_length=64, max_length=64)
    items: list[dict[str, Any]] = Field(default_factory=list)

class ScopeClassifyRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    baseline_items: list[dict[str, Any]] = Field(default_factory=list)
    new_message: str = Field(..., min_length=1)
    privacy_mode: str = Field("off", pattern="^(off|redact|no_ai)$")

class ChangeOrderItem(BaseModel):
    model_config = ConfigDict(extra="forbid")
    description: str = Field(..., min_length=1)
    hours: float = Field(..., gt=0)

class ChangeOrderRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    items: list[ChangeOrderItem] = Field(default_factory=list)
    hourly_rate: float = 1000.0
    currency: str = "INR"
    tax_percent: float | None = None
    deadline_impact: str | None = None
    output_language: str = "en"
    privacy_mode: str = Field("off", pattern="^(off|redact|no_ai)$")

class IntakeFormRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    items: list[dict[str, Any]] = Field(default_factory=list)
    output_language: str = Field("en", min_length=2)
    privacy_mode: str = Field("off", pattern="^(off|redact|no_ai)$")

class IntakeAnswerItem(BaseModel):
    model_config = ConfigDict(extra="forbid")
    question_id: str
    item_id: str
    answer_text: str = Field(..., max_length=10000)

class IntakeMergeRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    items: list[dict[str, Any]] = Field(default_factory=list)
    answers: list[IntakeAnswerItem] = Field(default_factory=list)

def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(title=settings.api_title, version="0.1.0")

    app.add_middleware(RequestIDMiddleware)
    
    cors_origins = settings.cors_origins_list
    app.add_middleware(
        CORSMiddleware,
        allow_origins=cors_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
        expose_headers=["X-Request-ID"],
    )

    @app.exception_handler(HTTPException)
    async def http_exception_handler(request: Request, exc: HTTPException) -> JSONResponse:
        request_id = getattr(request.state, "request_id", "unknown")
        status_code = exc.status_code
        error_code = "HTTP_ERROR"
        if status_code == 429:
            error_code = "RATE_LIMIT_EXCEEDED"
        elif status_code == 404:
            error_code = "NOT_FOUND"
        elif status_code == 400:
            error_code = "BAD_REQUEST"
        elif status_code == 409:
            error_code = "CONFLICT"
        elif status_code == 413:
            error_code = "PAYLOAD_TOO_LARGE"
        elif status_code == 415:
            error_code = "UNSUPPORTED_MEDIA_TYPE"
        
        return JSONResponse(
            status_code=status_code,
            content={
                "type": f"https://httpstatuses.com/{status_code}",
                "title": exc.detail if isinstance(exc.detail, str) else "Error",
                "status": status_code,
                "detail": exc.detail,
                "code": error_code,
                "request_id": request_id,
            },
        )

    @app.exception_handler(StarletteHTTPException)
    async def starlette_http_exception_handler(request: Request, exc: StarletteHTTPException) -> JSONResponse:
        request_id = getattr(request.state, "request_id", "unknown")
        status_code = exc.status_code
        error_code = "NOT_FOUND" if status_code == 404 else "HTTP_ERROR"
        return JSONResponse(
            status_code=status_code,
            content={
                "type": f"https://httpstatuses.com/{status_code}",
                "title": exc.detail,
                "status": status_code,
                "detail": exc.detail,
                "code": error_code,
                "request_id": request_id,
            },
        )

    @app.exception_handler(RequestValidationError)
    async def validation_exception_handler(request: Request, exc: RequestValidationError) -> JSONResponse:
        request_id = getattr(request.state, "request_id", "unknown")
        return JSONResponse(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            content={
                "type": "https://httpstatuses.com/422",
                "title": "Validation Error",
                "status": 422,
                "detail": str(exc),
                "code": "VALIDATION_ERROR",
                "request_id": request_id,
            },
        )

    @app.exception_handler(ValidationError)
    async def pydantic_validation_exception_handler(request: Request, exc: ValidationError) -> JSONResponse:
        request_id = getattr(request.state, "request_id", "unknown")
        return JSONResponse(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            content={
                "type": "https://httpstatuses.com/422",
                "title": "Validation Error",
                "status": 422,
                "detail": str(exc),
                "code": "VALIDATION_ERROR",
                "request_id": request_id,
            },
        )

    @app.exception_handler(LLM_UNAVAILABLE)
    async def llm_unavailable_handler(request: Request, exc: LLM_UNAVAILABLE) -> JSONResponse:
        request_id = getattr(request.state, "request_id", "unknown")
        return JSONResponse(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            content={
                "type": "https://httpstatuses.com/503",
                "title": "AI model unavailable",
                "status": 503,
                "detail": str(exc),
                "code": "LLM_UNAVAILABLE",
                "request_id": request_id,
            },
        )

    @app.exception_handler(LLM_INVALID_OUTPUT)
    async def llm_invalid_output_handler(request: Request, exc: LLM_INVALID_OUTPUT) -> JSONResponse:
        request_id = getattr(request.state, "request_id", "unknown")
        return JSONResponse(
            status_code=status.HTTP_502_BAD_GATEWAY,
            content={
                "type": "https://httpstatuses.com/502",
                "title": "AI model returned invalid output",
                "status": 502,
                "detail": str(exc),
                "code": "LLM_INVALID_OUTPUT",
                "request_id": request_id,
            },
        )

    @app.exception_handler(LLM_TIMEOUT)
    async def llm_timeout_handler(request: Request, exc: LLM_TIMEOUT) -> JSONResponse:
        request_id = getattr(request.state, "request_id", "unknown")
        return JSONResponse(
            status_code=status.HTTP_504_GATEWAY_TIMEOUT,
            content={
                "type": "https://httpstatuses.com/504",
                "title": "AI model request timed out",
                "status": 504,
                "detail": str(exc),
                "code": "LLM_TIMEOUT",
                "request_id": request_id,
            },
        )

    @app.get("/api/health", dependencies=[Depends(rate_limiter)])
    async def health_check() -> dict[str, Any]:
        settings = get_settings()
        llm_configured = bool(settings.anthropic_api_key and settings.anthropic_api_key.strip())
        return {
            "status": "healthy",
            "llm_configured": llm_configured,
        }

    @app.get("/api/trust-report", dependencies=[Depends(rate_limiter)], response_model=None)
    async def get_trust_report() -> Response:
        results_md_path = os.path.join(os.path.dirname(os.path.dirname(__file__)), "eval", "results.md")
        if os.path.exists(results_md_path):
            with open(results_md_path, "r", encoding="utf-8") as f:
                content = f.read()
            return PlainTextResponse(content=content, media_type="text/markdown")
        return JSONResponse(
            status_code=404,
            content={"status": "no_evaluation_run_yet", "message": "No evaluation report available yet."}
        )

    @app.post("/api/analyze", dependencies=[Depends(rate_limiter)])
    async def analyze_text(body: AnalyzeRequest) -> dict[str, Any]:
        if not body.text and not body.thread:
            raise HTTPException(status_code=422, detail="Either text or thread must be provided.")

        settings = get_settings()
        client = None
        if body.privacy_mode != "no_ai":
            if settings.anthropic_api_key:
                client = AnthropicClient(api_key=settings.anthropic_api_key)
            else:
                raise LLM_UNAVAILABLE("Anthropic API key is not configured")

        result = await extract_requirements(
            client=client,
            text=body.text,
            thread=body.thread,
            privacy_mode=body.privacy_mode,
            output_language=body.output_language,
        )
        return result

    @app.post("/api/feasibility", dependencies=[Depends(rate_limiter)])
    async def evaluate_feasibility_endpoint(body: FeasibilityRequest) -> dict[str, Any]:
        settings = get_settings()
        client = None
        if body.privacy_mode != "no_ai":
            if settings.anthropic_api_key:
                client = AnthropicClient(api_key=settings.anthropic_api_key)
            else:
                raise LLM_UNAVAILABLE("Anthropic API key is not configured")

        result = await extract_feasibility_signals(
            client=client,
            text=body.text,
            privacy_mode=body.privacy_mode,
            hourly_rate=body.hourly_rate,
            weekly_hours=body.weekly_hours,
            currency=body.currency,
        )
        return result

    @app.post("/api/risk", dependencies=[Depends(rate_limiter)])
    async def evaluate_risk_endpoint(body: RiskRequest) -> dict[str, Any]:
        result = compute_risk_analysis({
            "items": body.items,
            "lexicon_items": body.lexicon_items,
            "contradictions": body.contradictions,
            "feasibility": body.feasibility,
        })
        return result

    @app.post("/api/negotiate", dependencies=[Depends(rate_limiter)])
    async def evaluate_negotiate_endpoint(body: NegotiateRequest) -> dict[str, Any]:
        settings = get_settings()
        client = None
        if body.privacy_mode != "no_ai":
            if settings.anthropic_api_key:
                client = AnthropicClient(api_key=settings.anthropic_api_key)
            else:
                raise LLM_UNAVAILABLE("Anthropic API key is not configured")

        result = await generate_negotiation_variants(
            client=client,
            brief=body.brief,
            items=body.items,
            target=body.target,
            tone=body.tone,
            output_language=body.output_language,
            privacy_mode=body.privacy_mode,
        )
        return result

    @app.post("/api/diff", dependencies=[Depends(rate_limiter)])
    async def evaluate_diff_endpoint(body: DiffRequest) -> dict[str, Any]:
        result = compute_diff(body.base, body.target)
        return result

    @app.post("/api/baseline/lock", dependencies=[Depends(rate_limiter)])
    async def baseline_lock_endpoint(body: BaselineRequest) -> dict[str, Any]:
        return lock_baseline(body.items)

    @app.post("/api/baseline/verify", dependencies=[Depends(rate_limiter)])
    async def baseline_verify_endpoint(body: BaselineVerifyRequest) -> dict[str, Any]:
        return verify_baseline(body.hash, body.items)

    @app.post("/api/scope/classify", dependencies=[Depends(rate_limiter)])
    async def scope_classify_endpoint(body: ScopeClassifyRequest) -> dict[str, Any]:
        settings = get_settings()
        client = None
        if body.privacy_mode != "no_ai":
            if settings.anthropic_api_key:
                client = AnthropicClient(api_key=settings.anthropic_api_key)
            else:
                raise LLM_UNAVAILABLE("Anthropic API key is not configured")

        result = await classify_scope_drift(
            client=client,
            baseline_items=body.baseline_items,
            new_message=body.new_message,
            privacy_mode=body.privacy_mode,
        )
        return result

    @app.post("/api/change-order", dependencies=[Depends(rate_limiter)])
    async def change_order_endpoint(body: ChangeOrderRequest) -> dict[str, Any]:
        settings = get_settings()
        client = None
        if body.privacy_mode != "no_ai":
            if settings.anthropic_api_key:
                client = AnthropicClient(api_key=settings.anthropic_api_key)
            else:
                raise LLM_UNAVAILABLE("Anthropic API key is not configured")

        result = await generate_change_order(
            client=client,
            items=[i.model_dump() for i in body.items],
            hourly_rate=body.hourly_rate,
            currency=body.currency,
            tax_percent=body.tax_percent,
            deadline_impact=body.deadline_impact,
            output_language=body.output_language,
            privacy_mode=body.privacy_mode,
        )
        return result

    @app.post("/api/intake/form", dependencies=[Depends(rate_limiter)])
    async def intake_form_endpoint(body: IntakeFormRequest) -> dict[str, Any]:
        settings = get_settings()
        client = None
        if body.privacy_mode != "no_ai":
            if settings.anthropic_api_key:
                client = AnthropicClient(api_key=settings.anthropic_api_key)
            else:
                raise LLM_UNAVAILABLE("Anthropic API key is not configured")

        result = await generate_intake_form(
            client=client,
            items=body.items,
            output_language=body.output_language,
            privacy_mode=body.privacy_mode,
        )
        return result

    @app.post("/api/intake/merge", dependencies=[Depends(rate_limiter)])
    async def intake_merge_endpoint(body: IntakeMergeRequest) -> dict[str, Any]:
        result = merge_intake_answers(
            current_items=body.items,
            answers=[a.model_dump() for a in body.answers],
        )
        return result

    @app.post("/api/ingest/file", dependencies=[Depends(rate_limiter)])
    async def ingest_file(file: UploadFile = File(...)) -> dict[str, Any]:
        file_bytes = await file.read()
        filename = file.filename or "unknown.txt"
        content_type = file.content_type
        result = extract_file_content(file_bytes, filename, content_type)
        return result

    @app.post("/api/thread/parse", dependencies=[Depends(rate_limiter)])
    async def parse_thread(body: ThreadParseRequest) -> dict[str, Any]:
        messages = parse_thread_export(body.export_text)
        return {"messages": messages}

    @app.post("/api/export/markdown", dependencies=[Depends(rate_limiter)])
    async def export_markdown_endpoint(body: ExportRequest) -> PlainTextResponse:
        md_text = export_markdown(body.brief, body.items, body.questions)
        return PlainTextResponse(content=md_text, media_type="text/markdown")

    @app.post("/api/export/pdf", dependencies=[Depends(rate_limiter)])
    async def export_pdf_endpoint(body: ExportRequest) -> Response:
        pdf_bytes = export_pdf(body.brief, body.items, body.questions)
        return Response(content=pdf_bytes, media_type="application/pdf")

    return app

app = create_app()

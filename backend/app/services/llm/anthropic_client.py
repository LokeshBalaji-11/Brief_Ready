import asyncio
import json
import logging
import re

import httpx
from pydantic import BaseModel

from app.services.llm.base import LLM_TIMEOUT, LLM_UNAVAILABLE

logger = logging.getLogger("brief_ready.llm.omniroute")

DEFAULT_OMNIROUTE_BASE_URL = "http://localhost:20128"
DEFAULT_OMNIROUTE_MODEL = "auto"


def _strip_code_fences(raw: str) -> str:
    text = raw.strip()
    match = re.match(r"^```(?:json)?\s*\n?(.*?)\n?```\s*$", text, re.DOTALL | re.IGNORECASE)
    if match:
        return match.group(1).strip()
    return text


class OmniRouteClient:
    """OpenAI-compatible LLM client routing requests through OmniRoute."""

    def __init__(
        self,
        api_key: str,
        model: str = DEFAULT_OMNIROUTE_MODEL,
        base_url: str = DEFAULT_OMNIROUTE_BASE_URL,
        timeout: float = 45.0,
    ) -> None:
        self.api_key = api_key.strip()
        self.model = (model or DEFAULT_OMNIROUTE_MODEL).strip()
        self.base_url = (base_url or DEFAULT_OMNIROUTE_BASE_URL).rstrip("/")
        self.timeout = timeout
        if self.base_url.endswith("/v1"):
            self.api_url = f"{self.base_url}/chat/completions"
        else:
            self.api_url = f"{self.base_url}/v1/chat/completions"

    async def generate_json(
        self,
        system: str,
        user: str,
        schema: type[BaseModel],
    ) -> str:
        if not self.api_key:
            raise LLM_UNAVAILABLE("OmniRoute API key is not configured (set OMNIROUTE_API_KEY)")

        headers = {
            "Authorization": f"Bearer {self.api_key}",
            "Content-Type": "application/json",
        }

        schema_json = json.dumps(schema.model_json_schema(), ensure_ascii=False)
        system_prompt = (
            f"{system}\n\n"
            f"JSON Schema:\n{schema_json}\n\n"
            "You must output ONLY valid JSON matching the JSON Schema above. "
            "Do not include markdown code fences, commentary, or extra keys."
        )

        payload = {
            "model": self.model,
            "max_tokens": 4096,
            "temperature": 0.2,
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user},
            ],
        }

        max_retries = 2
        backoff = 1.0

        for attempt in range(max_retries + 1):
            try:
                async with httpx.AsyncClient(timeout=self.timeout) as client:
                    response = await client.post(self.api_url, headers=headers, json=payload)

                if response.status_code == 200:
                    data = response.json()
                    choices = data.get("choices") or []
                    if choices and isinstance(choices[0], dict):
                        message = choices[0].get("message") or {}
                        content = message.get("content") or ""
                        if isinstance(content, list):
                            content = "".join(
                                part.get("text", "")
                                for part in content
                                if isinstance(part, dict)
                            )
                        return _strip_code_fences(str(content))
                    content_blocks = data.get("content", [])
                    text = "".join(
                        block.get("text", "")
                        for block in content_blocks
                        if isinstance(block, dict) and block.get("type") == "text"
                    )
                    return _strip_code_fences(text)
                is_transient_combo_400 = (
                    response.status_code == 400 and '"action":"retry"' in response.text.replace(" ", "")
                )
                if response.status_code in (429, 500, 502, 503, 504) or is_transient_combo_400:
                    if attempt < max_retries:
                        logger.warning(
                            "OmniRoute transient error %s, retrying (attempt %s)...",
                            response.status_code,
                            attempt + 1,
                        )
                        await asyncio.sleep(backoff)
                        backoff *= 2
                        continue
                    raise LLM_UNAVAILABLE(
                        f"OmniRoute proxy unavailable (status {response.status_code}): {response.text}"
                    )
                raise LLM_UNAVAILABLE(
                    f"OmniRoute proxy error (status {response.status_code}): {response.text}"
                )

            except httpx.TimeoutException as e:
                if attempt < max_retries:
                    logger.warning("OmniRoute timeout, retrying...")
                    await asyncio.sleep(backoff)
                    backoff *= 2
                    continue
                raise LLM_TIMEOUT(f"OmniRoute proxy timeout after {self.timeout}s") from e
            except httpx.RequestError as e:
                if attempt < max_retries:
                    logger.warning("OmniRoute network request error, retrying...")
                    await asyncio.sleep(backoff)
                    backoff *= 2
                    continue
                raise LLM_UNAVAILABLE(f"OmniRoute network request error: {e}") from e
        return ""


AnthropicClient = OmniRouteClient

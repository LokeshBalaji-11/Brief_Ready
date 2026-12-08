from collections.abc import Callable
from typing import Any

from pydantic import BaseModel

from app.services.llm.base import LLM_UNAVAILABLE, LLMClient


class FakeLLMClient(LLMClient):
    def __init__(self, responses: list[str | Exception | Callable[..., str | Exception]]):
        self.responses = list(responses)
        self.call_count = 0
        self.history: list[dict[str, Any]] = []

    async def generate_json(
        self,
        system: str,
        user: str,
        schema: type[BaseModel]
    ) -> str:
        self.history.append({"system": system, "user": user, "schema": schema})
        if not self.responses:
            raise LLM_UNAVAILABLE("No more canned responses configured in FakeLLMClient")
        
        resp = self.responses.pop(0)
        self.call_count += 1
        
        if isinstance(resp, Exception):
            raise resp
        if callable(resp):
            res = resp(system, user, schema)
            if isinstance(res, Exception):
                raise res
            return str(res)
        return str(resp)

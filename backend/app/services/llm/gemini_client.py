import asyncio
import logging

import httpx
from pydantic import BaseModel

from app.services.llm.base import LLM_TIMEOUT, LLM_UNAVAILABLE

logger = logging.getLogger("brief_ready.llm.gemini")

class GeminiClient:
    def __init__(self, api_key: str, model: str = "gemini-1.5-pro", timeout: float = 30.0) -> None:
        self.api_key = api_key
        self.model = model
        self.timeout = timeout
        self.api_url = f"https://generativelanguage.googleapis.com/v1beta/models/{self.model}:generateContent"

    async def generate_json(
        self,
        system: str,
        user: str,
        schema: type[BaseModel]
    ) -> str:
        if not self.api_key:
            raise LLM_UNAVAILABLE("Gemini API key is not configured")

        url = f"{self.api_url}?key={self.api_key}"
        headers = {
            "content-type": "application/json",
        }

        schema_dict = schema.model_json_schema()

        payload = {
            "system_instruction": {
                "parts": [{"text": system}]
            },
            "contents": [
                {
                    "role": "user",
                    "parts": [{"text": user}]
                }
            ],
            "generationConfig": {
                "response_mime_type": "application/json",
                "response_schema": schema_dict,
            }
        }

        max_retries = 2
        backoff = 1.0

        for attempt in range(max_retries + 1):
            try:
                async with httpx.AsyncClient(timeout=self.timeout) as client:
                    response = await client.post(url, headers=headers, json=payload)
                
                if response.status_code == 200:
                    data = response.json()
                    candidates = data.get("candidates", [])
                    if not candidates:
                        raise LLM_UNAVAILABLE("Gemini returned no candidates")
                    parts = candidates[0].get("content", {}).get("parts", [])
                    text = "".join(part.get("text", "") for part in parts)
                    return text
                elif response.status_code in (429, 500, 502, 503, 504):
                    if attempt < max_retries:
                        logger.warning(f"Gemini transient error {response.status_code}, retrying...")
                        await asyncio.sleep(backoff)
                        backoff *= 2
                        continue
                    else:
                        raise LLM_UNAVAILABLE(f"Gemini API unavailable (status {response.status_code}): {response.text}")
                else:
                    raise LLM_UNAVAILABLE(f"Gemini API error (status {response.status_code}): {response.text}")

            except httpx.TimeoutException as e:
                if attempt < max_retries:
                    logger.warning("Gemini timeout, retrying...")
                    await asyncio.sleep(backoff)
                    backoff *= 2
                    continue
                raise LLM_TIMEOUT(f"Gemini API timeout after {self.timeout}s") from e
            except httpx.RequestError as e:
                if attempt < max_retries:
                    logger.warning("Gemini network request error, retrying...")
                    await asyncio.sleep(backoff)
                    backoff *= 2
                    continue
                raise LLM_UNAVAILABLE(f"Gemini network request error: {e}") from e
        return ""

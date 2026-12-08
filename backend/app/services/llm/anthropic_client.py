import asyncio
import logging

import httpx
from pydantic import BaseModel

from app.services.llm.base import LLM_TIMEOUT, LLM_UNAVAILABLE

logger = logging.getLogger("brief_ready.llm.anthropic")

class AnthropicClient:
    def __init__(self, api_key: str, model: str = "claude-3-5-sonnet-20241022", timeout: float = 30.0) -> None:
        self.api_key = api_key
        self.model = model
        self.timeout = timeout
        self.api_url = "https://api.anthropic.com/v1/messages"

    async def generate_json(
        self,
        system: str,
        user: str,
        schema: type[BaseModel]
    ) -> str:
        if not self.api_key:
            raise LLM_UNAVAILABLE("Anthropic API key is not configured")

        headers = {
            "x-api-key": self.api_key,
            "anthropic-version": "2023-06-01",
            "content-type": "application/json",
        }

        payload = {
            "model": self.model,
            "max_tokens": 4096,
            "system": system + "\n\nYou must output ONLY valid JSON matching the requested schema.",
            "messages": [
                {"role": "user", "content": user}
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
                    content_blocks = data.get("content", [])
                    text = "".join(block.get("text", "") for block in content_blocks if block.get("type") == "text")
                    return text
                elif response.status_code in (429, 500, 502, 503, 504):
                    if attempt < max_retries:
                        logger.warning(f"Anthropic transient error {response.status_code}, retrying (attempt {attempt+1})...")
                        await asyncio.sleep(backoff)
                        backoff *= 2
                        continue
                    else:
                        raise LLM_UNAVAILABLE(f"Anthropic API unavailable (status {response.status_code}): {response.text}")
                else:
                    raise LLM_UNAVAILABLE(f"Anthropic API error (status {response.status_code}): {response.text}")

            except httpx.TimeoutException as e:
                if attempt < max_retries:
                    logger.warning("Anthropic timeout, retrying...")
                    await asyncio.sleep(backoff)
                    backoff *= 2
                    continue
                raise LLM_TIMEOUT(f"Anthropic API timeout after {self.timeout}s") from e
            except httpx.RequestError as e:
                if attempt < max_retries:
                    logger.warning("Anthropic network request error, retrying...")
                    await asyncio.sleep(backoff)
                    backoff *= 2
                    continue
                raise LLM_UNAVAILABLE(f"Anthropic network request error: {e}") from e
        return ""

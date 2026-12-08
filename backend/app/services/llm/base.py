from typing import Protocol, runtime_checkable

from pydantic import BaseModel


class LLMError(Exception):
    """Base exception for LLM operations."""

class LLM_UNAVAILABLE(LLMError):
    """Raised when the LLM service is unavailable, unconfigured, or encounters unrecoverable errors."""

class LLM_INVALID_OUTPUT(LLMError):
    """Raised when LLM output cannot be parsed or validated against schema after repair."""

class LLM_TIMEOUT(LLMError):
    """Raised when the LLM request times out."""

@runtime_checkable
class LLMClient(Protocol):
    async def generate_json(
        self,
        system: str,
        user: str,
        schema: type[BaseModel]
    ) -> str:
        """Generate JSON response from system and user prompts matching schema."""
        ...

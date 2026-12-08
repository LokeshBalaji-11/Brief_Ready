import json
import logging
from typing import TypeVar

from pydantic import BaseModel, ValidationError

from app.services.llm.base import LLM_INVALID_OUTPUT, LLMClient

T = TypeVar("T", bound=BaseModel)

logger = logging.getLogger("brief_ready.llm.repair")

async def validate_and_repair_json(
    client: LLMClient,
    system: str,
    user: str,
    schema: type[T]
) -> T:
    """
    Generate JSON from LLM, validate into Pydantic model T.
    If parsing or validation fails, perform exactly ONE repair retry feeding the validation error back,
    then raise LLM_INVALID_OUTPUT if it still fails.
    """
    raw_output = await client.generate_json(system, user, schema)

    error_msg = None
    try:
        data = json.loads(raw_output)
        return schema.model_validate(data)
    except (json.JSONDecodeError, ValidationError) as e:
        error_msg = str(e)
        logger.warning(f"Initial LLM output validation failed: {error_msg}. Attempting repair retry.")

    repair_system = (
        f"{system}\n\n"
        "CRITICAL: Your previous output was invalid JSON or did not match the required Pydantic schema.\n"
        f"Validation error:\n{error_msg}\n\n"
        "Please fix the error and output ONLY valid JSON matching the schema."
    )
    repair_user = (
        f"Previous response:\n{raw_output}\n\n"
        f"Original request:\n{user}"
    )

    try:
        repaired_output = await client.generate_json(repair_system, repair_user, schema)
    except Exception as e:
        raise LLM_INVALID_OUTPUT(f"Repair attempt failed due to LLM error: {e}") from e

    try:
        data = json.loads(repaired_output)
        return schema.model_validate(data)
    except (json.JSONDecodeError, ValidationError) as e:
        final_error = str(e)
        raise LLM_INVALID_OUTPUT(
            f"LLM output failed validation after repair. Initial error: {error_msg}. Repair error: {final_error}"
        ) from e

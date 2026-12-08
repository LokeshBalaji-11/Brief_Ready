import pytest
from pydantic import BaseModel, Field

from app.services.llm.base import LLM_INVALID_OUTPUT, LLM_TIMEOUT, LLM_UNAVAILABLE
from app.services.llm.json_repair import validate_and_repair_json
from tests.fakes import FakeLLMClient


class SampleSchema(BaseModel):
    message: str = Field(..., description="A greeting message")
    status: str = Field(..., description="Status string")

@pytest.mark.asyncio
async def test_fake_client_good() -> None:
    client = FakeLLMClient(['{"message": "Hello 🚀", "status": "active"}'])
    res = await validate_and_repair_json(
        client,
        system="System prompt हिन्दी తెలుగు",
        user="User query 🚀",
        schema=SampleSchema
    )
    assert res.message == "Hello 🚀"
    assert res.status == "active"
    assert client.call_count == 1

@pytest.mark.asyncio
async def test_json_repair_success_on_retry() -> None:
    client = FakeLLMClient([
        "not valid json {missing quotes",
        '{"message": "Repaired 🚀", "status": "ok"}'
    ])
    res = await validate_and_repair_json(
        client,
        system="System",
        user="User",
        schema=SampleSchema
    )
    assert res.message == "Repaired 🚀"
    assert res.status == "ok"
    assert client.call_count == 2
    assert "Validation error" in client.history[1]["system"]
    assert "Previous response:" in client.history[1]["user"]

@pytest.mark.asyncio
async def test_schema_validation_repair_retry() -> None:
    client = FakeLLMClient([
        '{"message": "missing status"}',
        '{"message": "fixed", "status": "success"}'
    ])
    res = await validate_and_repair_json(
        client,
        system="System हिन्दी తెలుగు",
        user="User 🚀",
        schema=SampleSchema
    )
    assert res.message == "fixed"
    assert res.status == "success"
    assert client.call_count == 2

@pytest.mark.asyncio
async def test_json_repair_fails_after_retry() -> None:
    client = FakeLLMClient([
        "bad json 1",
        "bad json 2"
    ])
    with pytest.raises(LLM_INVALID_OUTPUT):
        await validate_and_repair_json(
            client,
            system="System",
            user="User",
            schema=SampleSchema
        )
    assert client.call_count == 2

@pytest.mark.asyncio
async def test_llm_timeout_raises_directly() -> None:
    client = FakeLLMClient([LLM_TIMEOUT("Timed out")])
    with pytest.raises(LLM_TIMEOUT):
        await validate_and_repair_json(
            client,
            system="System",
            user="User",
            schema=SampleSchema
        )

@pytest.mark.asyncio
async def test_llm_unavailable_raises_directly() -> None:
    client = FakeLLMClient([LLM_UNAVAILABLE("Service down")])
    with pytest.raises(LLM_UNAVAILABLE):
        await validate_and_repair_json(
            client,
            system="System",
            user="User",
            schema=SampleSchema
        )

@pytest.mark.asyncio
async def test_multilingual_inputs() -> None:
    class MultiSchema2(BaseModel):
        text: str
        lang: str

    client = FakeLLMClient([
        '{"text": "नमस्ते (Hindi), నమస్కారం (Telugu), Hinglish bhai 🚀", "lang": "mixed"}'
    ])
    res = await validate_and_repair_json(
        client,
        system="Translate and process in हिन्दी, తెలుగు, Hinglish and English 🤖",
        user="नमस्ते 🚀 నమస్కారం bhai",
        schema=MultiSchema2
    )
    assert "नमस्ते" in res.text
    assert "నమస్కారం" in res.text
    assert res.lang == "mixed"

"""Mocked contract tests for the Groq runtime adapter."""

import json

import httpx
import pytest

from app.config import RuntimeSettings
from app.runtime.exceptions import RuntimeResponseError
from app.runtime.groq_runtime import GroqRuntime
from app.schemas import GenerationRequest


def make_runtime(handler):
    client = httpx.Client(transport=httpx.MockTransport(handler))
    settings = RuntimeSettings(
        runtime_provider="groq",
        groq_api_key="test-secret",
    )
    return GroqRuntime(settings=settings, client=client)


def test_generate_sends_server_side_key_and_configured_groq_model():
    received = {}

    def handler(request):
        received["authorization"] = request.headers["authorization"]
        received["payload"] = json.loads(request.content)
        return httpx.Response(
            200,
            json={
                "model": "qwen/qwen3.8-27b",
                "choices": [
                    {
                        "message": {"content": "Hello"},
                        "finish_reason": "stop",
                    }
                ],
                "usage": {"prompt_tokens": 8, "completion_tokens": 1},
            },
        )

    runtime = make_runtime(handler)
    result = runtime.generate(GenerationRequest(prompt="Say hello", max_new_tokens=42))

    assert received["authorization"] == "Bearer test-secret"
    assert received["payload"]["model"] == "qwen/qwen3.8-27b"
    assert received["payload"]["max_completion_tokens"] == 42
    assert result.text == "Hello"
    assert result.done is True


def test_generate_rejects_response_without_text():
    runtime = make_runtime(
        lambda _request: httpx.Response(200, json={"choices": [{"message": {}}]})
    )

    with pytest.raises(RuntimeResponseError):
        runtime.generate(GenerationRequest(prompt="Say hello"))


def test_groq_runtime_requires_api_key():
    with pytest.raises(ValueError, match="GROQ_API_KEY"):
        GroqRuntime(settings=RuntimeSettings(runtime_provider="groq"))

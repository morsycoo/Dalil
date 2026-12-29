"""Pydantic schemas for the HADOTA web API."""

from typing import Literal

from app.rag.models import Citation

from pydantic import BaseModel, ConfigDict, Field, field_validator


class StrictRequestModel(BaseModel):
    """Base model that rejects unexpected request fields."""

    model_config = ConfigDict(
        extra="forbid",
        str_strip_whitespace=False,
    )


class CreateConversationRequest(StrictRequestModel):
    """Request to create a new conversation."""

    title: str | None = Field(
        default=None,
        max_length=100,
        description="Optional display title for the conversation.",
    )

    @field_validator("title")
    @classmethod
    def validate_title(cls, value: str | None) -> str | None:
        if value is not None and not value.strip():
            raise ValueError("title must not be empty or whitespace-only.")
        return value


class SendMessageRequest(StrictRequestModel):
    """Request to send a user message."""

    content: str = Field(
        min_length=1,
        max_length=4000,
        description="The user's message.",
    )
    
    mode: Literal["general_chat", "document_qa"] = Field(
        default="general_chat",
        description="Assistant mode for this message.",
    )
    document_text: str | None = Field(default=None, max_length=100000)
    document_name: str | None = Field(default=None, max_length=200)
    images: list[str] = Field(default_factory=list, max_length=3)
    language: Literal["ar", "en"] = Field(
        default="ar",
        description="Preferred response language for this turn.",
    )

    @field_validator("content", mode="before")
    @classmethod
    def validate_content(cls, value: object) -> str:
        if not isinstance(value, str):
            raise ValueError("content must be a string.")
        if not value.strip():
            raise ValueError("content must not be empty or whitespace-only.")
        return value

    @field_validator("images")
    @classmethod
    def validate_images(cls, value: list[str]) -> list[str]:
        if any(
            not isinstance(image, str)
            or not image.startswith("data:image/jpeg;base64,")
            or len(image) > 3_500_000
            for image in value
        ):
            raise ValueError("images must be bounded JPEG data URLs.")
        if sum(map(len, value)) > 3_500_000:
            raise ValueError("Combined image data exceeds the request limit.")
        return value


class SessionResponse(BaseModel):
    """Public session creation response."""

    model_config = ConfigDict(extra="forbid")

    status: str = "ok"
    session_id: str | None = None


class ConversationResponse(BaseModel):
    """Public conversation creation response."""

    model_config = ConfigDict(extra="forbid")

    conversation_id: str
    title: str | None = None


class MessageResponse(BaseModel):
    """Public response containing a completed assistant message."""

    model_config = ConfigDict(extra="forbid")

    conversation_id: str
    role: str = "assistant"
    content: str
    mode: Literal["general_chat", "document_qa"] | None = None
    status: Literal["answered", "insufficient_evidence"] | None = None
    citations: list[Citation] | None = None
    title: str | None = None
    done: bool = True
    continuation_available: bool = False



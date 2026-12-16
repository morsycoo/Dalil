"""Text preparation utilities for the embedding subsystem."""

from app.embeddings.config import EmbeddingConfig


def prepare_passage_text(
    text: str,
    config: EmbeddingConfig,
) -> str:
    """Prepare chunk text with the configured passage prefix."""

    if not isinstance(text, str):
        raise TypeError("text must be a string.")

    if not text.strip():
        raise ValueError("text must not be empty or whitespace-only.")

    prefix = config.passage_prefix

    if text.startswith(prefix):
        return text

    return f"{prefix}{text}"

def prepare_query_text(
    text: str,
    config: EmbeddingConfig,
) -> str:
    """Prepare a user query with the configured query prefix."""

    if not isinstance(text, str):
        raise TypeError("text must be a string.")

    normalized_text = text.strip()

    if not normalized_text:
        raise ValueError("text must not be empty or whitespace-only.")

    prefix = config.query_prefix

    if normalized_text.startswith(prefix):
        return normalized_text

    return f"{prefix}{normalized_text}"

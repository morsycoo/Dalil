"""Tests for passage text preparation."""

import pytest

from app.embeddings.config import EmbeddingConfig
from app.embeddings.text import (
    prepare_passage_text,
    prepare_query_text,
)


@pytest.fixture
def config():
    return EmbeddingConfig()


def test_adds_passage_prefix(config):
    text = "Machine learning is useful."

    result = prepare_passage_text(text, config)

    assert result == "passage: Machine learning is useful."


def test_does_not_duplicate_existing_prefix(config):
    text = "passage: Machine learning is useful."

    result = prepare_passage_text(text, config)

    assert result == text


def test_preserves_original_whitespace(config):
    text = "  Machine learning is useful.  "

    result = prepare_passage_text(text, config)

    assert result == "passage:   Machine learning is useful.  "
    assert text == "  Machine learning is useful.  "


@pytest.mark.parametrize("text", ["", " ", "\n", "\t  "])
def test_rejects_empty_or_whitespace_only_text(text, config):
    with pytest.raises(ValueError):
        prepare_passage_text(text, config)


@pytest.mark.parametrize("text", [None, 123, 1.5, [], {}])
def test_rejects_non_string_input(text, config):
    with pytest.raises(TypeError):
        prepare_passage_text(text, config)


def test_uses_custom_passage_prefix():
    config = EmbeddingConfig(passage_prefix="document: ")

    result = prepare_passage_text("Example content.", config)

    assert result == "document: Example content."


def test_adds_query_prefix(config):
    text = "What is semantic retrieval?"

    result = prepare_query_text(text, config)

    assert result == "query: What is semantic retrieval?"


def test_does_not_duplicate_existing_query_prefix(config):
    text = "query: What is semantic retrieval?"

    result = prepare_query_text(text, config)

    assert result == text


def test_strips_external_whitespace(config):
    text = "  What is semantic retrieval?  "

    result = prepare_query_text(text, config)

    assert result == "query: What is semantic retrieval?"


def test_preserves_internal_whitespace(config):
    text = "What  is   semantic retrieval?"

    result = prepare_query_text(text, config)

    assert result == "query: What  is   semantic retrieval?"


def test_preserves_arabic_unicode(config):
    text = "\u0645\u0627 \u0647\u0648 \u0627\u0644\u0627\u0633\u062a\u0631\u062c\u0627\u0639 \u0627\u0644\u062f\u0644\u0627\u0644\u064a\u061f"

    result = prepare_query_text(text, config)

    assert result == f"query: {text}"


def test_preserves_mixed_arabic_english(config):
    text = "RAG \u0648 Embeddings \u0641\u064a \u0627\u0644\u0630\u0643\u0627\u0621 \u0627\u0644\u0627\u0635\u0637\u0646\u0627\u0639\u064a!"

    result = prepare_query_text(text, config)

    assert result == f"query: {text}"


@pytest.mark.parametrize("text", ["", " ", "\n", "\t  "])
def test_rejects_empty_or_whitespace_only_query(text, config):
    with pytest.raises(ValueError):
        prepare_query_text(text, config)


@pytest.mark.parametrize("text", [None, 123, 1.5, [], {}])
def test_rejects_non_string_query(text, config):
    with pytest.raises(TypeError):
        prepare_query_text(text, config)


def test_uses_custom_query_prefix():
    config = EmbeddingConfig(query_prefix="search: ")

    result = prepare_query_text("Example query.", config)

    assert result == "search: Example query."

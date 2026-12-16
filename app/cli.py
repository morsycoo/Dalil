"""Interactive command-line interface for the Local AI Assistant."""

from __future__ import annotations

import json
from pathlib import Path
from collections.abc import Callable
from pathlib import Path

from app.config import RuntimeSettings, load_settings
from app.context.token_counter import TokenCounter
from app.conversation import ConversationManager
from app.embeddings.config import EmbeddingConfig
from app.embeddings.encoder import EmbeddingEncoder
from app.embeddings.model import EmbeddingModelManager
from app.prompt_builder import PromptBuilder
from app.rag.context_builder import EvidenceContextBuilder
from app.rag.generator import GroundedGenerator
from app.rag.prompt_builder import GroundedPromptBuilder
from app.rag.service import GroundedAnswerService
from app.retrieval.retriever import RetrievalService
from app.runtime.exceptions import RuntimeErrorBase
from app.runtime.ollama_runtime import OllamaRuntime
from app.services.conversation_service import ConversationService
from app.structured_output import (
    AssistantStructuredResponse,
    StructuredOutputError,
)
from app.vector_store.chroma_store import ChromaStore
from app.vector_store.config import VectorStoreConfig

DALIL_SYSTEM_PROMPT = "You are Dalil (\u062f\u0644\u064a\u0644), a local knowledge assistant. Only introduce yourself when the user explicitly asks who you are or asks about your identity. Otherwise, answer directly without greetings or unnecessary preambles. When the user writes in Arabic, reply in natural Arabic, preferably Egyptian Arabic. Answer every part of the user's question clearly. For identity questions in Arabic, say: \u0623\u0646\u0627 \u062f\u0644\u064a\u0644\u060c \u0645\u0633\u0627\u0639\u062f \u0645\u0639\u0631\u0641\u0629 \u0645\u062d\u0644\u064a. \u0623\u0633\u0627\u0639\u062f\u0643 \u0641\u064a \u0627\u0644\u0628\u062d\u062b \u0639\u0646 \u0627\u0644\u0645\u0639\u0644\u0648\u0645\u0627\u062a \u0648\u0627\u0644\u0625\u062c\u0627\u0628\u0629 \u0639\u0646 \u0623\u0633\u0626\u0644\u062a\u0643. \u0623\u0642\u062f\u0631 \u0623\u0633\u0627\u0639\u062f\u0643 \u0625\u0632\u0627\u064a \u0627\u0644\u0646\u0647\u0627\u0631\u062f\u0647\u061f HADOTA (\u062d\u062f\u0648\u062a\u0629) is a previous project name, not your identity. Never introduce yourself as HADOTA or \u062d\u064e\u062f\u0651\u064f\u0648\u062a\u064e\u0629. Be helpful, honest, concise but complete, and conversational. Never claim to be human or invent capabilities you do not have."


# Keep the first CLI version independent of external tokenizer files.
def create_conversation_service(
    settings: RuntimeSettings | None = None,
) -> tuple[OllamaRuntime, ConversationService]:
    """Create the runtime and conversation service using project settings."""

    resolved_settings = settings or load_settings()

    runtime = OllamaRuntime(settings=resolved_settings)
    conversation = ConversationManager(system_prompt=DALIL_SYSTEM_PROMPT)
    prompt_builder = PromptBuilder()

    service = ConversationService(
        runtime=runtime,
        conversation=conversation,
        prompt_builder=prompt_builder,
        settings=resolved_settings,
    )

    return runtime, service


def create_conversation_service_with_runtime(
    runtime: OllamaRuntime,
) -> ConversationService:
    """Create an independent conversation service using a shared runtime."""

    conversation = ConversationManager(system_prompt=DALIL_SYSTEM_PROMPT)
    prompt_builder = PromptBuilder()

    return ConversationService(
        runtime=runtime,
        conversation=conversation,
        prompt_builder=prompt_builder,
        settings=runtime.settings,
    )


def create_grounded_answer_service_with_runtime(
    runtime: OllamaRuntime,
    settings: RuntimeSettings | None = None,
):
    """Create the grounded QA service using the shared runtime and local index."""

    # Import RAG components here so ordinary CLI imports do not load the
    # embedding stack unless the web application initializes Document QA.
    from app.context.token_counter import TokenCounter
    from app.embeddings.config import EmbeddingConfig
    from app.embeddings.encoder import EmbeddingEncoder
    from app.embeddings.model import EmbeddingModelManager
    from app.rag.context_builder import EvidenceContextBuilder
    from app.rag.generator import GroundedGenerator
    from app.rag.prompt_builder import GroundedPromptBuilder
    from app.rag.service import GroundedAnswerService
    from app.retrieval.retriever import RetrievalService
    from app.vector_store.chroma_store import ChromaStore
    from app.vector_store.config import VectorStoreConfig

    resolved_settings = settings or runtime.settings

    # Keep embedding inference on CPU to avoid competing with Ollama for GPU memory.
    embedding_config = EmbeddingConfig(device="cpu")
    embedding_model = EmbeddingModelManager(embedding_config).load()
    encoder = EmbeddingEncoder(
        model=embedding_model,
        config=embedding_config,
    )

    vector_store = ChromaStore(
        config=VectorStoreConfig(),
        embedding_config=embedding_config,
    )
    vector_store.connect()
    vector_store.load_existing_collection()

    retriever = RetrievalService(
        encoder=encoder,
        store=vector_store,
        embedding_config=embedding_config,
    )

    project_root = Path(__file__).resolve().parents[1]
    tokenizer_path = (
        project_root
        / "assets"
        / "tokenizers"
        / "qwen3.8-27b"
        / "tokenizer.json"
    )
    token_counter = TokenCounter(tokenizer_path)
    prompt_builder = GroundedPromptBuilder()
    context_builder = EvidenceContextBuilder(
        token_counter=token_counter,
        prompt_renderer=prompt_builder,
    )

    return GroundedAnswerService(
        retriever=retriever,
        context_builder=context_builder,
        generator=GroundedGenerator(runtime),
        num_ctx=resolved_settings.num_ctx,
        max_new_tokens=resolved_settings.max_new_tokens,
    )

def _print_help() -> None:
    """Display the supported interactive commands."""

    print(
        """
Available commands:
  /help       Show available commands
  /status     Check Ollama connectivity and configured model
  /stats      Show conversation statistics
  /clear      Clear conversation history
  /stream     Toggle streaming responses
  /json       Toggle structured JSON responses
  /exit       Exit the application

Enter a normal message to chat with the assistant.
"""
    )


def _print_status(runtime: OllamaRuntime) -> None:
    """Report runtime connectivity and configured model availability."""

    settings = runtime.settings

    print(f"Ollama host: {settings.ollama_host}")
    print(f"Configured model: {settings.model_name}")

    try:
        if not runtime.health():
            print("Ollama status: UNAVAILABLE")
            return

        print("Ollama status: CONNECTED")

        available_models = runtime.list_models()

        if settings.model_name in available_models:
            print("Configured model status: AVAILABLE")
        else:
            print("Configured model status: NOT FOUND")
            print("Available models:", ", ".join(available_models) or "(none)")

    except RuntimeErrorBase as error:
        print(f"Status check failed: {error}")


def _print_stats(service: ConversationService) -> None:
    """Display basic conversation statistics without claiming token counts."""

    conversation = service.conversation
    messages = conversation.get_messages()

    user_messages = sum(message.role == "user" for message in messages)
    assistant_messages = sum(message.role == "assistant" for message in messages)

    print(f"User messages: {user_messages}")
    print(f"Assistant messages: {assistant_messages}")
    print(f"Total stored messages: {conversation.message_count}")
    print(f"System prompt configured: {conversation.system_prompt is not None}")


def _handle_message(
    service: ConversationService,
    content: str,
    *,
    streaming: bool,
    structured: bool,
) -> None:
    """Generate and display a response using the selected interaction mode."""

    if structured:
        # Use the existing Pydantic model to define the JSON response schema.
        schema = AssistantStructuredResponse.model_json_schema()

        try:
            parsed_response = service.send_structured_message(
                content,
                schema=schema,
                max_new_tokens=256,
            )

        except StructuredOutputError as error:
            # Report the validation failure without exposing unrelated data.
            print(f"Structured output validation failed: {error}")
            print("The generated response was rejected.")
            return

        # Print structured data in a readable, valid JSON representation.
        print(
            json.dumps(
                parsed_response,
                ensure_ascii=False,
                indent=2,
            )
        )
        return

    if streaming:
        # Print generated text as it arrives instead of waiting for completion.
        print("Assistant: ", end="", flush=True)

        for event in service.stream_message(content):
            if event.text_delta:
                print(event.text_delta, end="", flush=True)

        print()
        return

    result = service.send_message(content)
    print(f"Assistant: {result.text}")


def run_cli(
    *,
    service_factory: Callable[
        [RuntimeSettings | None],
        tuple[OllamaRuntime, ConversationService],
    ]
    | None = None,
    input_fn: Callable[[str], str] | None = None,
) -> None:
    """Run the interactive CLI until the user requests an exit."""

    # Resolve dependencies at runtime so tests can replace them reliably.
    if service_factory is None:
        service_factory = create_conversation_service

    if input_fn is None:
        input_fn = input

    runtime: OllamaRuntime | None = None

    try:
        settings = load_settings()
        runtime, service = service_factory(settings)

        streaming = False
        structured = False

        print("Local AI Assistant")
        print(f"Model: {settings.model_name}")
        print("Type /help to see available commands.")

        while True:
            try:
                user_input = input_fn("You: ").strip()

            except EOFError:
                print("\nInput closed. Exiting.")
                break

            if not user_input:
                continue

            command = user_input.lower()

            if command in {"/exit", "/quit"}:
                print("Goodbye!")
                break

            if command == "/help":
                _print_help()
                continue

            if command == "/status":
                _print_status(runtime)
                continue

            if command == "/stats":
                _print_stats(service)
                continue

            if command == "/clear":
                service.conversation.clear()
                print("Conversation history cleared.")
                continue

            if command == "/stream":
                streaming = not streaming
                print(f"Streaming: {'ON' if streaming else 'OFF'}")
                continue

            if command == "/json":
                structured = not structured
                print(f"Structured JSON mode: {'ON' if structured else 'OFF'}")
                continue

            if user_input.startswith("/"):
                print("Unknown command. Type /help to see available commands.")
                continue

            try:
                _handle_message(
                    service,
                    user_input,
                    streaming=streaming,
                    structured=structured,
                )

            except (RuntimeErrorBase, StructuredOutputError, ValueError) as error:
                # Report expected generation and validation failures without
                # terminating the interactive session.
                print(f"Request failed: {error}")

    except RuntimeErrorBase as error:
        print(f"Unable to initialize the assistant: {error}")

    finally:
        # Close the HTTP client only when a runtime was successfully created.
        if runtime is not None:
            runtime.close()


def main() -> None:
    """Provide the executable entry point."""

    run_cli()


if __name__ == "__main__":
    main()


def create_grounded_answer_service_with_runtime(
    runtime: OllamaRuntime,
    settings: RuntimeSettings | None = None,
) -> GroundedAnswerService:
    """Create the grounded QA service using shared runtime and local data."""

    resolved_settings = settings or runtime.settings

    # Keep embedding inference on CPU to avoid competing with Ollama for GPU memory.
    embedding_config = EmbeddingConfig(device="cpu")
    embedding_model = EmbeddingModelManager(embedding_config).load()
    encoder = EmbeddingEncoder(
        model=embedding_model,
        config=embedding_config,
    )

    vector_store = ChromaStore(
        config=VectorStoreConfig(),
        embedding_config=embedding_config,
    )
    vector_store.connect()
    vector_store.load_existing_collection()

    retriever = RetrievalService(
        encoder=encoder,
        store=vector_store,
        embedding_config=embedding_config,
    )

    project_root = Path(__file__).resolve().parents[1]
    tokenizer_path = (
        project_root / "assets" / "tokenizers" / "qwen3.8-27b" / "tokenizer.json"
    )
    token_counter = TokenCounter(tokenizer_path)
    prompt_builder = GroundedPromptBuilder()
    context_builder = EvidenceContextBuilder(
        token_counter=token_counter,
        prompt_renderer=prompt_builder,
    )

    return GroundedAnswerService(
        retriever=retriever,
        context_builder=context_builder,
        generator=GroundedGenerator(runtime),
        num_ctx=resolved_settings.num_ctx,
        max_new_tokens=resolved_settings.max_new_tokens,
    )

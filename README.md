# Dalil — Local Knowledge Assistant

**Ask your documents. Get grounded answers. Follow every answer back to its source.**

Dalil is a local-first knowledge assistant with two distinct experiences: **General Chat** for open-ended conversation and **Document QA** for answers grounded in a collection of local documents. In Document QA, Dalil retrieves relevant passages, uses them as evidence, and presents source references. When the indexed evidence is not enough, it can say so instead of inventing a document-based answer.

The web interface runs locally and is integrated with the existing HADOTA chat application. **Dalil** is the product and assistant name; **HADOTA** is the host application's historical name.

## See Dalil in action

### 60-second product walkthrough

[![Watch the Dalil demo](assets/dalil-general-chat-en.png)](assets/dalil-demo-en.mp4)

Open the [English demo video](assets/dalil-demo-en.mp4) to see a short General Chat and Document QA session.

### Screenshots

| Welcome | General Chat | General Chat in English |
|---|---|---|
| ![Dalil welcome screen](assets/dalil-welcome.png) | ![Dalil General Chat](assets/dalil-general-chat.png) | ![Dalil English General Chat](assets/dalil-general-chat-en.png) |

| Document QA with citations | Document QA when evidence is insufficient |
|---|---|
| ![Dalil answer with document citations](assets/dalil-document-qa-citations-en.png) | ![Dalil abstaining when evidence is insufficient](assets/dalil-document-qa-abstention-en.png) |

Additional Arabic screenshots are available as [`dalil-document-qa-citations.png`](assets/dalil-document-qa-citations.png) and [`dalil-document-qa-abstention.png`](assets/dalil-document-qa-abstention.png).

## What Dalil does

- **Chats locally:** General Chat sends requests to the configured local Ollama runtime.
- **Answers from your corpus:** Document QA retrieves passages from the local indexed collection and supplies them as evidence for answer generation.
- **Shows sources:** supported Document QA responses can include evidence labels, source filenames, and section paths.
- **Acknowledges gaps:** when the available passages do not support an answer, Document QA can return an `insufficient_evidence` result.
- **Keeps modes distinct:** General Chat and Document QA use separate answer paths, so document citations appear with document-grounded answers rather than ordinary chat.
- **Keeps conversations temporary:** the web application uses anonymous, in-memory sessions; it does not provide account registration or durable cloud conversation storage.

## How the RAG pipeline works

```text
Local source documents
        ↓
Discovery and text extraction
        ↓
Validated document and page records
        ↓
Structure-aware text chunks with provenance
        ↓
Multilingual E5 passage embeddings
        ↓
Persistent ChromaDB vector collection
        ↓
Question → E5 query embedding → ranked evidence
        ↓
Evidence context → local model → validated answer and citations
```

1. **Ingest:** discover supported files and extract text while retaining document and page identity.
2. **Chunk:** divide extracted text into passages suitable for embedding and retrieval, retaining useful source metadata.
3. **Embed and index:** generate normalized vectors and store chunks, vectors, and metadata in ChromaDB.
4. **Retrieve:** encode the question and search for semantically similar passages.
5. **Ground:** pass selected evidence to the local model and validate the answer status and citation references.
6. **Evaluate:** measure retrieval on a frozen dataset and review selected answers, citations, abstention, and local performance.

The stages can be explored in the six development notebooks in [`notebooks/`](notebooks/). See [README_notebooks.md](notebooks/README_notebooks.md) for a notebook-by-notebook guide and [README_knowledge_base.md](docs/README_knowledge_base.md) for the knowledge-base lifecycle.

## Architecture

| Area | Responsibility |
|---|---|
| `app/ingestion/` | File discovery, TXT/Markdown/PDF extraction, validated records, hashing, deduplication, and JSONL persistence. |
| `app/chunking/` | Markdown-aware chunking and source-preserving chunk records. |
| `app/embeddings/` | Embedding configuration, local model loading, passage/query preparation, and vector encoding. |
| `app/vector_store/` | Persistent ChromaDB client, metadata mapping, artifact validation, and batch indexing. |
| `app/retrieval/` | Query encoding, semantic search, ranked results, and source metadata. |
| `app/services/` | Conversation and generation orchestration. |
| `app/runtime/` | Local Ollama runtime interface, request handling, streaming, and normalized errors. |
| `app/web/` | FastAPI routes, anonymous sessions, conversation operations, and separate General Chat/Document QA dispatch. |
| `frontend/` | Arabic/English chat interface, Markdown rendering, mode selection, citations, and conversation controls. |
| `data/` | Processed corpus, evaluation data, and generated reports. Local vector-store data may be machine-specific. |
| `docs/` | Detailed implementation and evaluation guides. |
| `notebooks/` | Step-by-step experiments and pipeline development. |

### Web request flow

```text
Browser
  ├── General Chat ──> Conversation service ──> Ollama runtime
  └── Document QA ──> Retriever ──> Evidence/context builder
                                      └──> Grounded generation
                                           └──> Answer/citation validation
```

The browser uses a non-streaming chat response path in the documented implementation. Runtime and service components also expose streaming capabilities, but that does not mean the browser chat itself streams tokens.

## Knowledge base and model configuration

The documented embedding configuration uses:

| Setting | Recorded value |
|---|---|
| Embedding model | `intfloat/multilingual-e5-base` |
| Model revision | `ea6fe3baa7f6bfe27fbc99fde19d01b3e2bca610` |
| Vector dimension | `768` |
| Maximum sequence length | `512` tokens |
| Query prefix | `query: ` |
| Passage prefix | `passage: ` |
| Similarity metric | Cosine distance |
| ChromaDB collection | `hadota_chunks_e5_base_v1` |

The collection name retains an earlier host-project prefix; it does not change the product identity. The recorded original indexing baseline contains **228 chunks from 6 documents**. A later local-only Dalil identity record increased one development database to 229 records; it was not part of the original processed corpus and embedding artifacts. The baseline and that local database are separate snapshots.

The documented ingestion supports `.txt`, `.md`, and native-text `.pdf` files. Scanned PDFs require OCR, which is not part of the documented extraction flow. Review the [ingestion guide](docs/README_01_Document_Loading_and_Text_Extraction.md), [chunking guide](docs/README_02_text_chunking.md), and [embedding/vector database guide](docs/README_03_embeddings_and_vector_database.md) for details.

## Requirements

- Windows, macOS, or Linux with a supported Python installation; recorded project work used Python 3.13.
- A local Ollama installation with the configured chat model available. The example configuration uses `qwen3.8:27b`; change `MODEL_NAME` if your installed model has a different name.
- Python packages from `requirements.txt` for the application, ingestion, embedding, and vector-store components.
- For notebook work and development tools, install `requirements-dev.txt`.
- Local disk space and memory for the embedding model, Ollama model, source documents, and vector database.

The embedding model is configured for local files only. Make the required model files available locally before running ingestion, indexing, or retrieval that encodes text.

## Installation and local setup

Run these commands from the repository root in PowerShell:

```powershell
py -3.13 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
python -m pip install -r requirements.txt
```

For notebooks and development:

```powershell
python -m pip install -r requirements-dev.txt
```

Copy the example settings file and edit it if your local Ollama host or model differs:

```powershell
Copy-Item .env.example .env
```

Start Ollama and ensure the configured model is present. Then start the web application:

```powershell
python -m uvicorn app.web.main:app --host 127.0.0.1 --port 8000
```

Open [http://127.0.0.1:8000](http://127.0.0.1:8000). The server binds to loopback by default so it is available on the local machine. Stop it with `Ctrl+C` in the server terminal.

### Health checks

In a second PowerShell window:

```powershell
Invoke-RestMethod 'http://127.0.0.1:8000/api/health'
Invoke-RestMethod 'http://127.0.0.1:8000/api/ready'
```

`/api/health` reports process liveness. `/api/ready` checks whether the configured application runtime is ready to serve work.

## Configuration

The full local example is in [`env.example`](env.example). The application reads recognized values from `.env` and lets operating-system environment variables override them.

| Variable | Purpose | Example/default |
|---|---|---|
| `OLLAMA_HOST` | Ollama base URL | `http://127.0.0.1:11434` |
| `MODEL_NAME` | Local chat model identifier | `qwen3.8:27b` |
| `REQUEST_TIMEOUT_SECONDS` | Runtime request timeout | `120` |
| `KEEP_ALIVE` | Model retention hint passed to runtime | `5m` |
| `THINK` | Thinking setting where supported | `false` |
| `NUM_CTX` | Context-window setting | `4096` |
| `MAX_NEW_TOKENS` | Generation output limit | `512` |
| `TEMPERATURE` | Sampling temperature | `0.0` |
| `PUBLIC_MODE` | Enables stricter public-mode validation | `false` |
| `COOKIE_SECURE` | Secure-cookie requirement | `false` for local HTTP |
| `ALLOWED_ORIGINS` | Allowed origins for public mode | Empty for local-only mode |
| `MAX_MESSAGE_CHARS` | Message character limit | `4000` |
| `MAX_ACTIVE_SESSIONS` | In-memory session cap | `25` |
| `MAX_CONVERSATIONS_PER_SESSION` | Conversation cap per session | `5` |
| `SESSION_IDLE_TTL_SECONDS` | Idle session lifetime | `900` |
| `SESSION_ABSOLUTE_TTL_SECONDS` | Maximum session lifetime | `14400` |
| `SESSION_RATE_LIMIT_REQUESTS` | Per-session request limit | `10` per `60` seconds |
| `GLOBAL_GENERATION_RATE_LIMIT_REQUESTS` | Process-wide generation request limit | `20` per `60` seconds |
| `MAX_ACTIVE_GENERATIONS` | Simultaneous model generations | `1` |

The vector-store and embedding settings are defined in `app/vector_store/config.py` and `app/embeddings/config.py`; they are not runtime `.env` settings in the documented configuration. Do not turn on public mode by changing a single flag: it requires HTTPS, secure cookies, allowed origins, and all configured resource protections.

## Adding documents and rebuilding the index

Place source material in the configured raw knowledge-base directory, then inspect the ingestion options:

```powershell
python -m app.ingestion.cli --help
```

The default ingestion source is `knowledge base/raw`; processed document/page records are written under `data/knowledge_base/processed/`. Chunking, embedding generation, and ChromaDB indexing are separate stages. See the notebooks and guides before rebuilding the processed corpus or index.

Indexing writes to the persistent local collection. Back up local vector-store data before a deliberate rebuild or migration. Do not delete the ChromaDB directory as a generic troubleshooting step: that removes the local index.

## API overview

The FastAPI application serves the frontend and API from the same origin. The main documented routes are:

| Method | Route | Purpose |
|---|---|---|
| `GET` | `/api/health` | Liveness check. |
| `GET` | `/api/ready` | Runtime readiness check. |
| `POST` | `/api/session` | Create an anonymous session. |
| `POST` | `/api/session/close` | Close the current session. |
| `DELETE` | `/api/session` | End the session and clear its conversations. |
| `POST` | `/api/conversations` | Create a conversation. |
| `GET` | `/api/conversations` | List conversations owned by the session. |
| `GET` | `/api/conversations/{conversation_id}` | Load a conversation transcript. |
| `DELETE` | `/api/conversations/{conversation_id}` | Delete a conversation. |
| `POST` | `/api/conversations/{conversation_id}/messages` | Send a message in the selected mode. |
| `POST` | `/api/conversations/{conversation_id}/continue` | Continue a response stopped at the output limit. |

Conversation title editing and pinning are frontend conveniences; session conversations are temporary and held in memory by the server. They are not durable account-level records.

## Evaluation and recorded results

The project includes a frozen RAG dataset, saved retrieval runs, evaluation code, selected grounded-answer reviews, and local integration observations. Refer to [`docs/README_06_RAG_Evaluation.md`](docs/README_06_RAG_Evaluation.md) for dataset scope, recorded metrics, commands, and limitations.

The evaluation guide records a 25-case dataset, 228 chunks across six source documents, and retrieval metrics computed from saved runs. Selected answer/citation reviews and a two-case abstention sample are not aggregate guarantees. The documented performance measurements came from one Windows machine and the configured local Ollama model. Treat these as reproducibility evidence for that run, not promises for other hardware, corpora, or questions.

## Tests

Install development dependencies, then run the suite from the repository root:

```powershell
python -m pytest tests -q
```

Run only the retrieval and RAG evaluation tests where those modules are present:

```powershell
python -m pytest tests/evaluation -q
```

Local Ollama smoke tests require Ollama and the configured model to be running. Unit tests and mocked-runtime tests do not imply that the model server is available. Test totals change as the project changes; consult the latest run output rather than treating historical counts in documentation as current.

## Project map

```text
.
├── app/                 # Ingestion, chunking, embeddings, retrieval, runtime, web app
├── assets/              # Demo video, screenshots, and other project assets
├── data/                # Processed data, evaluation inputs, and reports
├── docs/                # Detailed implementation guides
├── frontend/            # Browser UI and local vendor assets
├── knowledge base/raw/  # Source documents for ingestion
├── notebooks/           # Six-stage RAG development notebooks
├── reports/             # Recorded evaluation and project reports
├── tests/               # Unit, integration, and evaluation tests
├── .env.example         # Local configuration template
├── requirements.txt     # Runtime dependencies
└── requirements-dev.txt # Runtime plus notebook/test tooling
```

## Documentation

- [Notebook guide](notebooks/README_notebooks.md)
- [Knowledge-base guide](docs/README_knowledge_base.md)
- [Document loading and extraction](docs/README_01_Document_Loading_and_Text_Extraction.md)
- [Text chunking](docs/README_02_text_chunking.md)
- [Embeddings and vector database](docs/README_03_embeddings_and_vector_database.md)
- [Semantic retrieval](docs/README_04_semantic_retrieval.md)
- [Grounded answer generation](docs/README_05_grounded_answer_generation.md)
- [RAG evaluation](docs/README_06_RAG_Evaluation.md)

## Privacy and security boundaries

- The intended default is local development at `127.0.0.1`; inference uses the configured Ollama host.
- Anonymous conversation state is temporary and in memory. It is removed when a session expires, is closed, or the server process restarts.
- Do not put passwords, API keys, or confidential personal data into prompts unless you understand how the configured runtime and local machine handle them.
- `.env`, local vector-store files, generated caches, and model checkpoints should not be committed.
- The application is not described as publicly deployed, production-certified, or independently security-audited.
- Never expose Ollama's inference port directly to the public internet. Public sharing is a separate deployment task requiring its own network, origin, cookie, firewall, resource, and shutdown review.

## Current limitations

- Answer quality depends on the indexed material, chunk boundaries, retrieval configuration, and local language model.
- A source citation makes the answer traceable to indexed text, but does not certify that the source itself is true or current.
- Scanned PDF OCR is not included in the documented ingestion pipeline.
- The evaluated corpus and query set are small; their scores may not predict behavior on a different knowledge base.
- General Chat is model-generated and is not constrained to the local document corpus.
- The documented browser interaction is non-streaming, despite streaming support in lower-level runtime components.
- Session and conversation data is ephemeral rather than persisted as user accounts or durable chat history.

## License

This project is distributed under the [MIT License](LICENSE).

<div align="center">

# دليل | DALIL
### A bilingual knowledge assistant for asking questions and tracing answers to their sources
<p><a href="https://daliil.vercel.app/">🚀 Open the live Dalil demo</a></p>

<img src="assets/DALIL.png" alt="DALIL — Local Knowledge Assistant" width="900">

<p>
  <a href="https://github.com/morsycoo/Dalil"><img alt="Repository" src="https://img.shields.io/badge/Project-DALIL-102b3a?style=for-the-badge&logo=github&logoColor=white"></a>
  <img alt="Python 3.13" src="https://img.shields.io/badge/Python-3.13-3776AB?style=for-the-badge&logo=python&logoColor=white">
  <img alt="FastAPI" src="https://img.shields.io/badge/FastAPI-Backend-009688?style=for-the-badge&logo=fastapi&logoColor=white">
  <img alt="Ollama" src="https://img.shields.io/badge/Ollama-Local%20Inference-black?style=for-the-badge">
  <img alt="Qwen" src="https://img.shields.io/badge/Model-Qwen3.8%3A27B-7C3AED?style=for-the-badge">
  <img alt="ChromaDB" src="https://img.shields.io/badge/ChromaDB-Vector%20Search-5B4BDB?style=for-the-badge">
</p>
<p>
  <img alt="Tests" src="https://img.shields.io/badge/Tests-See%20verification%20notes-2E8B57?style=for-the-badge">
  <img alt="Deployment" src="https://img.shields.io/badge/Deployment-Local--First-D4A85A?style=for-the-badge">
</p>
<p>
  <a href="#live-demo">Live Demo</a> ·
  <a href="#what-is-dalil">What It Is</a> ·
  <a href="#architecture">Architecture</a> ·
  <a href="#the-engineering-journey">The Journey</a> ·
  <a href="#reliability-and-security-engineering">Reliability</a> ·
  <a href="#run-locally">Run Locally</a>
</p>
</div>

---

## What is Dalil?

> **Dalil (دليل)** is an Arabic word meaning *guide*, *one who guides*, or *evidence*, depending on context. The name reflects the project's purpose: help people find information in their own documents and guide them back to the sources behind an answer.

Dalil is a local-first Arabic/English knowledge assistant built around **retrieval-augmented generation (RAG)**. It combines a searchable local document collection with a language model running through Ollama. Users can have a general conversation or switch to Document QA, where the assistant retrieves relevant passages, generates an evidence-grounded response, and presents source citations. When the indexed evidence is not sufficient, Document QA can say so instead of inventing a document-based answer.

The application grew from the existing **HADOTA (حَدُّوتَة)** local chat application. HADOTA is the host application; **Dalil is the product identity and document assistant**. The old collection identifier and historical project notes may still use HADOTA because they record the earlier system that Dalil was integrated into.

### At a glance

| | Project detail |
|---|---|
| **Product** | DALIL \| دليل — Bilingual RAG Knowledge Assistant |
| **Meaning** | Arabic: guide, guide/person who leads, or evidence according to context |
| **Experience** | Arabic/English General Chat, indexed local Document QA, and hosted Q&A over uploaded text, PDFs, and images |
| **Web application** | FastAPI + Uvicorn, serving the frontend and API on one origin |
| **Inference runtime** | Ollama for local inference; optional Groq OpenAI-compatible API for hosted inference |
| **Recorded chat model** | `qwen3.8:27b` — a 27-billion-parameter model in the recorded setup |
| **Embedding model** | `intfloat/multilingual-e5-base`, pinned revision, 768-dimensional normalized vectors |
| **Vector database** | Persistent ChromaDB collection using cosine distance |
| **Backend** | Python 3.13, FastAPI, Pydantic, HTTPX, and modular RAG services |
| **Frontend** | Semantic HTML, CSS, and vanilla JavaScript; Arabic RTL and English LTR UI with a persistent language switch |
| **Knowledge sources** | Local `.txt`, `.md`, and native-text `.pdf` documents in the documented ingestion path |
| **Conversation storage** | Local sessions use the in-memory registry; public sessions use Upstash Redis with TTL. Public browser sessions are isolated per tab and expire automatically. |
| **Web response mode** | Non-streaming browser request/response; lower runtime layers support streaming |
| **Voice input** | Browser speech recognition fills the message box; audio is not uploaded to Dalil, and the user reviews/sends the resulting text |
| **Uploaded inputs** | Hosted Document QA accepts TXT, Markdown, text-based PDF, and DOCX files up to 4 MiB each, with up to 100,000 combined extracted characters. It also accepts up to 3 JPEG/PNG/WebP/GIF images per request; image data is resized and compressed to fit the 4 MiB request budget. Scanned PDFs requiring OCR are not supported. |
| **Recorded RAG corpus baseline** | 6 source documents, 228 chunks, 228 embeddings in the original indexed baseline |
| **Recorded evaluation** | Frozen 25-case dataset; retrieval metrics and selected answer/citation reviews |
| **Verification status** | See [Verification and results](#verification-and-results) for the exact run and its Ollama availability limitation |

Counts, metrics, model tags, and test outcomes above describe recorded project snapshots. They are evidence from those runs, not guarantees for every machine, database, dependency set, or future revision.

---

## Live Demo

> **Live demo:** [https://daliil.vercel.app](https://daliil.vercel.app) · The public Vercel deployment has been checked for readiness, tab-isolated sessions, General Chat, uploaded-text Document QA, and text-based PDF extraction.

The hosted app uses Groq with `qwen/qwen3.8-27b`; the local app continues to use Ollama by default. The Groq API key stays in server-side Vercel environment variables. Public sessions are anonymous, temporary, isolated per browser tab, and stored in Upstash Redis until expiry.

Hosted Document QA accepts `.txt`, `.md`, text-based `.pdf`, `.docx`, and common raster image files (`.jpg`, `.png`, `.webp`, `.gif`). Each document upload is limited to 4 MiB, PDF files are limited to 100 pages, and extracted text is limited to 100,000 characters combined per message on Groq (12,000 characters with the local Ollama runtime). Up to three images can be attached; the browser resizes and JPEG-compresses them to keep the total request within the 4 MiB application budget. Scanned PDFs that need OCR and legacy `.doc` files are not supported. Hosted answers use the text and images supplied with the question; they do not query the local ChromaDB collection or return indexed-corpus citations. Uploaded content is sent to the configured inference provider for answering. Vercel Functions have a 4.5 MB request/response payload limit, so the app deliberately caps request bodies at 4 MiB to leave room for encoding and JSON overhead.

The browser supports Arabic and English. Voice input uses browser speech recognition to fill the message box; audio recordings are not uploaded to Dalil. Provider quota and availability can vary, so the demo has no uptime guarantee.

### Hosted request path

```mermaid
flowchart LR
    B[Browser tab] -->|HTTPS + tab session token| V[FastAPI on Vercel]
    V <--> U[(Upstash Redis<br/>temporary sessions)]
    V --> G[Groq API<br/>qwen/qwen3.8-27b]
    V -->|Extract uploaded PDF text| P[PDF text extractor]
```

### Watch Dalil in Action

<p align="center">
  <a href="assets/dalil-demo-en.mp4">▶️ Watch the Dalil demo video</a>
</p>

GitHub does not consistently play MP4 files inline in a repository README. The link above opens the committed video asset; the image below provides a static preview and fallback.

### Application screenshot

<p align="center">
  <img src="assets/dalil-demo-en.gif" alt="Dalil application interface showing an English conversation" width="900">
</p>

This README intentionally uses one application screenshot. Additional product screenshots remain available in [`assets/`](assets/) but are not embedded here.

---

## Why this project matters

A fluent answer is not automatically a useful answer about a specific set of documents. A model may not have seen a project's private files, internal terminology, or latest documentation during training. Even when a response sounds confident, the user needs a way to inspect what it is based on.

Dalil makes the evidence path part of the application. It prepares a traceable corpus, retrieves passages for a question, supplies those passages to the local model, validates the answer's evidence references, and displays the source. If the retrieved passages do not support an answer, the application can represent that as an evidence gap.

The project is also a study in the engineering around a model. It connects document parsing, data contracts, chunking, embedding models, vector search, context budgeting, answer validation, citations, session lifecycles, UI behavior, and evaluation. Each stage has a notebook, implementation, tests, and a written guide so the decisions can be inspected rather than hidden behind one demo prompt.

### What makes the system useful

- **A local corpus, not a generic web search:** Document QA is scoped to the indexed source files.
- **Traceable answers:** citations expose the file and section path associated with retrieved evidence.
- **An explicit evidence-gap outcome:** a missing answer in the corpus can result in `insufficient_evidence`.
- **Two different assistant modes:** General Chat remains open-ended; Document QA uses the retrieval and grounding path.
- **A full pipeline:** documents are processed and indexed before query-time retrieval and generation.
- **Inspectable engineering:** notebooks and guides describe what was implemented, what was measured, and what remains a limitation.
- **Local interaction controls:** temporary sessions, conversation ownership checks, request limits, and bounded generation help keep resource use predictable on a personal machine.

These features improve traceability and control; they do not prove that a source document is true, that every answer is correct, or that a local installation is secure against every threat.

---

## Architecture

### System architecture

```mermaid
flowchart TB
    U[User]
    UI[Browser UI<br/>HTML · CSS · JavaScript]
    API[FastAPI / Uvicorn<br/>127.0.0.1:8000]
    MW[Request limits + schema validation<br/>safe errors · same-origin API]
    SM[SessionManager<br/>ownership · TTL · per-session caps]
    MODE{Selected mode}
    CHAT[General Chat service]
    QA[Grounded Answer Service]
    RET[Retriever<br/>E5 query encoder + Chroma search]
    DB[(Persistent ChromaDB<br/>chunks · vectors · metadata)]
    CTX[Evidence context builder<br/>token budget + citations]
    CS[ConversationService<br/>prompt/context + turn lifecycle]
    RT[OllamaRuntime<br/>HTTP adapter + result normalization]
    OL[Ollama local API<br/>127.0.0.1:11434]
    Q[Qwen model<br/>qwen3.8:27b]

    U --> UI
    UI <-->|Same-origin HTTP + tab-scoped anonymous session token| API
    API --> MW --> SM --> MODE
    MODE -->|General Chat| CHAT --> CS
    MODE -->|Document QA| QA --> RET
    RET <-->|Ranked passages + metadata| DB
    RET --> CTX --> QA
    CS --> RT --> OL --> Q
    Q --> OL --> RT --> CS
    CS --> CHAT
    CHAT --> API
    QA --> API
```

### Document QA request lifecycle

```mermaid
flowchart TD
    A[User selects Ask Your Documents and submits a question]
    B[Validate request and resolve anonymous session]
    C[Prepare question with E5 query prefix]
    D[Generate normalized query embedding]
    E[Search ChromaDB by cosine distance]
    F[Validate retrieved chunk/source metadata]
    G[Select evidence within available context budget]
    H[Build evidence-grounded generation request]
    I[Call the configured local Ollama model]
    J[Validate answer status, evidence IDs, and citations]
    K[Render answer and source cards]
    L[Return insufficient_evidence when the evidence does not support an answer]

    A --> B --> C --> D --> E --> F --> G --> H --> I --> J
    J -->|Supported answer| K
    J -->|Insufficient support| L
```

### What happens when a user sends a message?

1. The browser sends the message, selected mode, and conversation identifier to FastAPI.
2. The web layer validates the request, resolves the anonymous session, checks conversation ownership, and applies size, rate, and concurrency controls.
3. General Chat routes to the existing conversation service. Document QA routes to retrieval and grounded-answer services.
4. In Document QA, the query encoder searches the persistent collection and returns ranked chunks with provenance metadata.
5. The evidence builder chooses passages under the configured context budget; the prompt asks the local model to ground claims in those passages.
6. The answer service validates the response status and confirms that evidence identifiers/citations map to retrieved material.
7. The API returns the completed response. The browser renders Markdown and, for Document QA, source and evidence-status details.

### Architectural boundaries

| Component | Owns | Deliberately does not own |
|---|---|---|
| `frontend/` | Input, mode selection, rendering, navigation, copy/retry controls, and source display | Direct Ollama access or authoritative server-side session ownership |
| `app/web/main.py` | FastAPI lifecycle, routes, validation, mode dispatch, and HTTP error mapping | Chroma indexing or UI DOM behavior |
| `app/web/sessions.py` | Anonymous session registry, conversation ownership, expiry, locks, and limits | Durable database-backed accounts or permanent history |
| `app/services/conversation_service.py` | Conversation turns, context preparation, runtime orchestration, completion checks, and rollback | Browser presentation or cookie policy |
| `app/rag/` | Evidence construction, grounded prompting/generation, answer status, and citation validation | General web search or claims outside supplied evidence |
| `app/retrieval/` | Query preparation, semantic search, result validation, and ranked source records | Answer generation |
| `app/embeddings/` | Model configuration, local model loading, query/passage prefixing, and vector encoding | Chat completion or document extraction |
| `app/vector_store/` | ChromaDB connection, collection configuration, metadata mapping, and indexing integrity | Frontend sessions or answer policy |
| `app/ingestion/` | Discovery, extraction, record creation, hashing, and JSONL persistence | Chunking, embeddings, retrieval, or model inference |
| `app/chunking/` | Structure-aware chunk creation and source-position preservation | Vector search or text generation |
| `app/runtime/` | Ollama HTTP integration, request/result contracts, and normalized runtime errors | RAG evidence selection or chat UI state |

### Process and data boundaries

- The documented launch uses `127.0.0.1:8000`; this binds the web application to the local machine.
- FastAPI serves the UI and API from one origin. The browser does not send model requests directly to Ollama.
- Ollama normally listens on local port `11434`; that port must not be published directly to the public internet.
- Conversation/session state is anonymous and temporary. Local mode keeps it in memory; public mode persists it in Upstash Redis until the configured TTL expires. The hosted frontend stores an opaque session token in `sessionStorage`, so a new tab receives a separate session instead of reusing another tab's conversation list.
- Source files, processed JSONL records, embedding archives, ChromaDB files, and generated evaluation reports have separate roles and lifecycles.
- The original 228-record index and the later development database containing one extra identity record are different snapshots. The identity addition was not represented in the original processed chunks/embedding manifest.
- The browser uses a completed-response request/response path. Runtime/service-level streaming support does not mean that browser SSE/fetch streaming is implemented.

---

## Feature map

### General Chat and Document QA

- General Chat for open-ended Arabic, English, and mixed-language prompts.
- Separate Document QA mode backed by local semantic retrieval and evidence-grounded generation.
- Arabic RTL interface with English content support and Markdown-formatted answers.
- Evidence status, citations, source filenames, and section paths for supported document answers.
- An insufficient-evidence response when retrieved passages do not provide enough support.
- Retry and response continuation controls where the server reports continuation is available.

### Conversation management

- Start a new conversation and reopen conversations held in the current temporary session.
- Rename, pin/unpin, and delete conversations from the conversation list.
- Clicking the Dalil brand returns to the home/welcome view without implicitly creating another chat.
- Deleting the active conversation returns to the welcome view; a new conversation can be created when the user sends a message or chooses New Chat.
- Conversation ownership is enforced server-side through the anonymous session. In hosted mode, each tab sends its own opaque session token; the shared browser cookie is not used to select public sessions.

Title editing and pin state are browser-side convenience features; they are not a cloud account system or persistent cross-device conversation database.

### Ingestion and knowledge base

- Recursive discovery of supported local documents with file validation and size limits.
- UTF-8 `.txt` and `.md` extraction and page-wise native text extraction from `.pdf` files.
- Validated document/page/chunk records with deterministic identifiers and hashes.
- Duplicate-content and unchanged-document handling in the ingestion workflow.
- Markdown-aware chunking with source metadata retained for traceability.
- E5 passage embeddings and persistent ChromaDB indexing.

### Runtime and application behavior

- Local Ollama runtime adapter behind typed generation contracts.
- Conversation context budgeting with the configured local tokenizer assets.
- JSON and JSON Schema output capabilities in the underlying assistant runtime, with application-side validation.
- Anonymous session expiry, request/body/message limits, conversation caps, rate controls, per-conversation coordination, and a single active generation by default.
- Safe Markdown rendering through the local `marked` and DOMPurify frontend vendor assets where included and loaded.

---

## The engineering journey

The six notebooks form the main RAG development story: inspect source documents, prepare chunks, create searchable vectors, retrieve evidence, generate grounded answers, then evaluate and integrate the experience. Each notebook has a companion engineering guide under `docs/`.

### 1 — Document loading and text extraction

**Notebook:** [`01_document_loading_and_text_extraction.ipynb`](notebooks/01_document_loading_and_text_extraction.ipynb)  
**Guide:** [`README_01_Document_Loading_and_Text_Extraction.md`](docs/README_01_Document_Loading_and_Text_Extraction.md)

**Question:** How do we discover local knowledge sources and extract content without losing where it came from?

The notebook explores text extraction from Markdown, plain text, and PDF; recursively discovers candidate files; validates document and page schemas; serializes records; and persists JSONL. Later experiments check the actual corpus, extraction integrity, stable document IDs, source/content hashes, duplicate detection, update classification, and storage-failure rollback.

**Result:** reproducible document and page records that retain their source identity and boundaries. PDF extraction uses native text and is not OCR.

### 2 — Text chunking

**Notebook:** [`02_text_chunking.ipynb`](notebooks/02_text_chunking.ipynb)  
**Guide:** [`README_02_text_chunking.md`](docs/README_02_text_chunking.md)

**Question:** How should documents be divided into passages that remain useful for semantic search and answer context?

The notebook audits processed records and source structure, examines headings and Markdown blocks, defines chunk schemas, compares chunking strategies/configuration, and evaluates size, overlap, boundary, and provenance behavior. It validates chunk IDs, source references, content, and metadata before storing the processed corpus.

**Result:** bounded, traceable chunks linked back to source documents, pages, sections, and character positions.

### 3 — Embeddings and vector database

**Notebook:** [`03_embeddings_and_vector_database.ipynb`](notebooks/03_embeddings_and_vector_database.ipynb)  
**Guide:** [`README_03_embeddings_and_vector_database.md`](docs/README_03_embeddings_and_vector_database.md)

**Question:** How do we represent chunks as vectors, validate them, and persist them for search?

The notebook audits the local ML environment and dependencies; loads and validates the chunk corpus; checks source relationships and unique IDs; configures and inspects the pinned `intfloat/multilingual-e5-base` model; verifies tokenizer/model artifacts; produces normalized 768-dimensional vectors; saves an embedding archive and manifest; maps chunk metadata; and indexes batches into persistent ChromaDB using cosine distance. It checks ID alignment, artifact hashes, vector shape/dtype/normalization, collection configuration, reopening, persistence, and re-indexing behavior.

**Recorded baseline:** six documents, 228 chunks, 228 embeddings, and 228 ChromaDB records. Three records were sampled for content/metadata/vector comparison; this was not a full content comparison of all records. The notebook records the selected embedding device, batch size, and generation duration as unknown where they were not retained.

**Result:** a locally persisted semantic index aligned with the processed corpus and embedding artifacts.

### 4 — Semantic retrieval

**Notebook:** [`04_semantic_retrieval.ipynb`](notebooks/04_semantic_retrieval.ipynb)  
**Guide:** [`README_04_semantic_retrieval.md`](docs/README_04_semantic_retrieval.md)

**Question:** Can a natural-language query find useful passages in the existing collection, with enough metadata to cite them?

The notebook verifies the existing artifact/database baseline and inspects the embedding, vector-store, metadata, and result contracts. It prepares questions using the E5 `query: ` prefix, encodes queries with the same model configuration used for passages, performs cosine-distance searches, and inspects result ordering, scores/distances, chunk content, and source metadata. It explores retrieval behavior and error handling without treating index creation as retrieval-quality evidence.

**Result:** ranked candidate evidence with source provenance for the next stage. A close vector distance is a ranking signal, not a guarantee that a passage answers the question.

### 5 — Grounded answer generation

**Notebook:** [`05_grounded_answer_generation.ipynb`](notebooks/05_grounded_answer_generation.ipynb)  
**Guide:** [`README_05_grounded_answer_generation.md`](docs/README_05_grounded_answer_generation.md)

**Question:** How should retrieved text be turned into a useful answer while preserving evidence boundaries?

The grounded-answer stage connects retrieval results to an evidence-context builder and prompt, budgets evidence for the model context, and calls the configured local runtime. It defines answer/evidence/citation contracts, checks that referenced evidence belongs to the retrieved set, maps source filenames and section paths, normalizes completion status, and represents insufficient evidence distinctly from an answered result. Failure, incomplete generation, invalid citations, and unsupported claims are treated as explicit cases rather than silently promoted to successful answers.

**Result:** a structured Document QA response that can be rendered with citations or with an evidence-gap status.

### 6 — RAG evaluation and HADOTA integration

**Notebook:** [`06_rag_evaluation_and_hadota_integration.ipynb`](notebooks/06_rag_evaluation_and_hadota_integration.ipynb)  
**Guide:** [`README_06_RAG_Evaluation.md`](docs/README_06_RAG_Evaluation.md)

**Question:** What can the current corpus/retriever demonstrate, how should it be measured, and how does the feature fit into the existing chat app?

The notebook uses a frozen multilingual dataset and saved retrieval results to calculate ranking metrics. It reviews selected grounded answers and citation coverage, records a small abstention sample, reports local timing observations, and documents integration checks for General Chat versus Document QA, API dispatch, citation history, frontend rendering, session isolation, and failure behavior.

**Recorded evaluation scope:** a 25-case dataset with 12 direct-answerable, 6 multi-chunk, 4 unanswerable, and 3 weak-match cases. Retrieval metrics below were calculated over saved run data; they do not establish performance for arbitrary corpora or new questions. Selected-case answer/citation reviews and two abstention cases are not aggregate quality guarantees.

**Result:** an integrated local Document QA mode and an explicit record of measured behavior, assumptions, and limits.

---

## Technology stack

### Application stack

| Layer | Technology | Role |
|---|---|---|
| Language | Python 3.13 | Backend, ingestion, chunking, embeddings, retrieval, runtime orchestration, CLI, and tests. |
| Web framework | FastAPI | API routes, request validation, lifecycle, and mode dispatch. |
| ASGI server | Uvicorn | Serves the local web application. |
| Inference runtime | Ollama | Hosts the configured local language model and exposes its HTTP API. |
| Chat model | `qwen3.8:27b` | Local text generation in the recorded development configuration; 27B parameters. |
| HTTP client | HTTPX | Communicates with the Ollama API through a runtime adapter. |
| Data contracts | Pydantic | Validates runtime, ingestion, chunk, retrieval, and web request/result models. |
| Structured output | `jsonschema` | Validates JSON Schema-constrained model outputs in the assistant runtime. |
| Configuration | `python-dotenv` + environment variables | Loads validated local settings and overrides. |
| Testing | pytest | Unit, integration, mocked-runtime, web/session, evaluation, and selected real-Ollama checks. |

### RAG and knowledge-base stack

| Layer | Technology | Role |
|---|---|---|
| Document extraction | PyMuPDF (`pymupdf`) | Extracts native text and page boundaries from supported PDFs. |
| Text processing | Project ingestion and chunking modules | Normalize extracted text, preserve structure, and produce source-linked passages. |
| Embedding model | `intfloat/multilingual-e5-base` | Encodes document passages and user queries into multilingual dense vectors. |
| Embedding framework | Sentence Transformers + PyTorch | Loads the local embedding model and computes normalized vectors. |
| Tokenization | Hugging Face Tokenizers / model tokenizer assets | Prepares model text and supports token-aware context accounting. |
| Vector database | ChromaDB | Persists passage text, embeddings, and source metadata; performs cosine search. |
| Evaluation | Project evaluation package + frozen JSON dataset | Measures retrieval ranking and records selected answer/citation reviews. |

### Frontend stack

| Layer | Technology | Role |
|---|---|---|
| Markup | HTML | Semantic chat structure, landmarks, labels, and accessible controls. |
| Styling | CSS | Dark navy/teal visual system, responsive layout, states, and Arabic RTL presentation. |
| Browser logic | Vanilla JavaScript | API requests, conversation state, mode selection, rendering, retry, navigation, and source cards. |
| Markdown | `marked` | Parses assistant Markdown where the local vendor package is present and loaded. |
| Sanitization | DOMPurify | Sanitizes rendered HTML generated from Markdown where the local vendor package is present and loaded. |
| Node.js | Node syntax checker / vendor package workflow | Development support; Node is not required to serve the already-built local frontend. |

### Learning and experiment stack

| Technology / artifact | Role in the project |
|---|---|
| Jupyter notebooks | Step-by-step experiments and recorded evidence for the six RAG stages. |
| PyTorch | Embedding model execution and educational tensor/ML experiments where applicable. |
| Transformers / Tokenizers | Model and tokenizer configuration inspection and tokenization experiments. |
| NumPy | Vector shape, dtype, normalization, and numerical validation. |
| Synthetic examples | Explain concepts that the high-level runtime does not expose directly; labeled as simulations, not live model internals. |
| JSON / JSONL artifacts | Persist document, page, chunk, embedding-manifest, evaluation, and report data. |

Dependency versions in notebooks may vary by stage. Use `requirements.txt` and `requirements-dev.txt` for the current checkout rather than assuming every notebook package is needed by the running web application.

---

## Reliability and security engineering

The web application includes bounded local-use controls for request sizes, sessions, and model work. These are operational guardrails; they are not measured capacity limits, a third-party penetration test, or proof of production readiness.

### Resource policy

| Control | Documented default | Why it exists |
|---|---:|---|
| Maximum request body | `4,194,304` bytes (4 MiB) | Bounds incoming payload size, including uploaded documents, compressed images, JSON overhead, and chunked bodies; stays below Vercel Functions' 4.5 MB payload ceiling. |
| Maximum message size | `4,000` characters | Limits per-message input. |
| Active anonymous sessions | `25` | Bounds the in-memory session registry. |
| Conversations per session | `5` | Limits temporary conversation state. |
| Idle session TTL | `900` seconds (15 minutes) | Expires inactive sessions. |
| Absolute session lifetime | `14,400` seconds (4 hours) | Caps session age even with activity. |
| Per-session generation rate | `10` requests / `60` seconds | Limits repeated generation by one session. |
| Process-wide generation rate | `20` requests / `60` seconds | Bounds aggregate generation requests. |
| Active generations | `1` | Avoids unbounded contention for the local model. |
| Page-close grace period | 30 seconds in the documented HADOTA lifecycle | Treats browser close as a best-effort signal rather than immediate session deletion. |

These values are validated by application configuration and may be constrained further in public-mode validation. They are not throughput promises. The model's memory use and response time depend on the host machine and Ollama setup.

### API routes

The route decorators in `app/web/main.py` are the source of truth if the following table becomes stale.

| Method | Route | Purpose |
|---|---|---|
| `GET` | `/api/health` | Web-process liveness; does not prove model availability. |
| `GET` | `/api/ready` | Checks local runtime and configured model readiness. |
| `POST` | `/api/session` | Creates or resolves the caller's anonymous session. |
| `POST` | `/api/session/close` | Best-effort page-close signal with a grace period. |
| `DELETE` | `/api/session` | Ends the current session and clears its conversations. |
| `POST` | `/api/conversations` | Creates a conversation for the current session. |
| `GET` | `/api/conversations` | Lists conversations owned by the current session. |
| `GET` | `/api/conversations/{conversation_id}` | Loads an owned conversation transcript. |
| `DELETE` | `/api/conversations/{conversation_id}` | Deletes an owned conversation; a busy conversation can reject deletion. |
| `POST` | `/api/conversations/{conversation_id}/continue` | Continues an incomplete response when available. |
| `POST` | `/api/conversations/{conversation_id}/messages` | Sends a message in the selected mode and returns the completed response. |

### Error and state-handling principles

- **`409 Conflict`:** conversation is busy or continuation state is invalid.
- **`413 Payload Too Large`:** the request body exceeds its configured cap.
- **`422 Unprocessable Entity`:** the payload fails validation or configured message limits.
- **`429 Too Many Requests`:** a rate limit is reached or the single generation slot is busy.
- **`503 Service Unavailable`:** local inference is unavailable or generation did not complete.
- **Safe errors:** internal validation/runtime details are not echoed as arbitrary public responses.
- **Turn lifecycle:** incomplete and failed operations are not treated as completed assistant answers; rollback/retry paths preserve coherent conversation state.
- **Citation validation:** document citations must map to evidence returned for the response; UI source labels are not fabricated from arbitrary model text.

### The hard bugs and design risks that shaped the work

| Risk or failure mode | Engineering response | What this does not claim |
|---|---|---|
| File extraction can lose page or source identity | Keep document/page records and provenance through processing | Text extraction is not perfect OCR or layout reconstruction. |
| Chunk boundaries can separate a fact from its heading/context | Preserve Markdown structure and source metadata during chunking | Every chunk is guaranteed to be semantically complete. |
| Query and passage vectors can become incompatible | Use the same pinned E5 model revision, dimension, normalization, and role-specific prefixes | Model choice is proven optimal for all corpora. |
| Chunks and embeddings can be misaligned or stale | Validate hashes, IDs, dimensions, dtype, normalization, and manifest metadata before indexing | A database-only custom record automatically synchronizes with processed artifacts. |
| Nearest passages may not answer the question | Ground generation in selected evidence and support an insufficient-evidence result | Similarity alone is proof of relevance or factual support. |
| A model may cite evidence it did not receive | Validate evidence IDs and citation mappings against retrieved results | A valid citation alone proves every answer claim. |
| Model output may stop at a token limit | Track completion state and expose continuation where available | Completion means the answer is correct or complete semantically. |
| Invalid structured output can corrupt history | Parse and validate structured output before treating it as a successful turn | Schema validity proves truth. |
| Two requests can mutate one conversation simultaneously | Conversation operations use coordination/locking and return a busy response when appropriate | All possible thread schedules have been formally proven safe. |
| Local inference can be overloaded | Rate limits, request caps, session caps, and one generation slot bound work | These values are performance benchmarks or comprehensive abuse protection. |
| User navigates while an answer is generating | Reload/associate the result with the correct active transcript | Browser token streaming is implemented. |
| Browser close events can be missed | Use close as a best-effort signal; idle/absolute TTL cleanup remains authoritative | Session cleanup depends only on page unload. |
| Web liveness may be mistaken for model readiness | Separate `/api/health` and `/api/ready` | A healthy web process guarantees Ollama can generate. |

---

## Model experiments: observed vs. simulated

The project separates what was observed from a real local runtime from examples used to teach a concept.

| Topic | Evidence | Interpretation |
|---|---|---|
| Document extraction | Actual local files processed by extraction code | Results describe the supported test files and native PDF text; they do not demonstrate OCR. |
| Embeddings | Vectors generated by the configured local E5 model | Observed for the recorded pinned model revision and input corpus. |
| Retrieval | Distances and ranked passages returned by ChromaDB | A ranking observation; not proof that a passage supports the final answer. |
| Chat generation | Real Ollama request/response in recorded smoke runs | Depends on local model version, host hardware, settings, and model availability. |
| Citation and answer review | Selected answer cases checked against retrieved source text | Case-level review, not a full-dataset independent audit. |
| Retrieval metrics | Frozen ground-truth dataset and saved retrieval output | Reproducible for the saved dataset/run; not a guarantee for new questions. |
| Abstention | Two reviewed answerable/unanswerable cases in the recorded sample | Too small to predict general abstention performance. |
| Latency | Client/local measurements on one Windows machine | Includes environment and runtime effects; not a controlled benchmark. |
| RAG diagrams and examples | Explanatory flow descriptions | Architecture explanations, not runtime traces unless explicitly tied to a recorded run. |

The general principle is the same throughout the notebooks: model-visible outputs, stored artifacts, test observations, synthetic examples, and human interpretation are labeled as different kinds of evidence.

---

## Verification and results

### Evaluation snapshot

The recorded RAG evaluation uses the frozen dataset `local_mini_rag_ground_truth`, version `1.0.0`, with SHA-256 `aa5893ace879e4790487397c4de6799b90d381c779a09b332fadfc8315051c2b`.

| Dataset group | Cases |
|---|---:|
| Direct-answerable | 12 |
| Multi-chunk | 6 |
| Unanswerable | 4 |
| Weak-match | 3 |
| **Total** | **25** |

The saved retrieval run contains 35 records. The evaluator scored 24 answerable query variants at K = 1, 3, 5, and 10.

| K | Hit rate | Precision | Recall | MRR | nDCG |
|---:|---:|---:|---:|---:|---:|
| 1 | 54.17% | 54.17% | 43.06% | 54.17% | 54.17% |
| 3 | 91.67% | 37.50% | 81.25% | 72.22% | 71.27% |
| 5 | 91.67% | 24.17% | 85.42% | 72.22% | 73.24% |
| 10 | 100.00% | 14.17% | 97.92% | 73.23% | 77.65% |

The higher K values increased hit rate and recall for this saved run; precision falls as more ranked positions are included. These figures characterize this dataset and retrieval snapshot only.

### Selected answer, citation, and abstention reviews

| Review | Recorded result | Evidence boundary |
|---|---:|---|
| D01 RuntimeInterface answer | 4/4 reference facts, 4/4 grounded claims, 4/4 citation coverage; rubric 10/10 | One selected direct-answer case. |
| M05 multi-chunk answer | 7/7 assessed facts supported by cited sources; 3 language variants reviewed | One selected multi-chunk case. |
| Abstention sample | 2 cases; recorded precision/recall/F1 each 100% | One answerable and one unanswerable example; not predictive at scale. |

### Automated test run in the available project snapshot

I reran `python -m pytest tests -q` in the project snapshot available for this README revision. The result was:

| Result | Count | Detail |
|---|---:|---|
| Passed | **909** | All collected project tests passed. |
| Failed | **0** | No test failures. |
| Warnings | **28** | ChromaDB legacy embedding-function configuration deprecation warnings. |
| Duration | **103.44 seconds** | Recorded wall-clock duration. |

This is the maintainer-provided Windows/Python 3.13 run recorded for this project snapshot. It is historical evidence and was not rerun in this editing environment, which has read access to the GitHub repository but not the developer\u2019s D: drive or its Ollama process.

### Recorded local performance observations

The evaluation report recorded these results on one Windows development machine with the configured Ollama model. Warm-up requests were excluded.

| Measurement | Runs | Mean | Median |
|---|---:|---:|---:|
| Retrieval latency | 10 | 23.368 ms | 13.561 ms |
| Context and prompt preparation | 10 | 5.667 ms | 5.376 ms |
| Generation wall-clock latency | 3 | 6,593.915 ms | 6,534.818 ms |
| End-to-end wall-clock latency | 3 | 6,647.313 ms | 6,648.863 ms |

These are observations from a small number of local runs, not latency guarantees or a controlled hardware benchmark.

---

## Hosted demo configuration and boundaries

The deployment uses `RUNTIME_PROVIDER=groq`, a server-side `GROQ_API_KEY`, `GROQ_MODEL_NAME=qwen/qwen3.8-27b`, `PUBLIC_MODE=true`, secure HTTPS settings, and Upstash Redis credentials stored in Vercel environment variables. Never place provider or database credentials in the repository or browser code. The local Ollama runtime remains available for local development.

The Groq model catalog lists a 131,072-token context and a 16,384-token maximum completion for this model; the application uses its configured output budget and can return shorter answers. Provider quota and availability depend on the account. See [Groq model information](https://console.groq.com/docs/model/qwen/qwen3.8-27b).

### Bilingual interface and speech input

The web interface supports Arabic (RTL) and English (LTR). The selected language is sent with each chat request and controls the response language. Local indexed Document QA grounds answers in ChromaDB passages; hosted uploaded-document QA grounds answers in the supplied TXT, Markdown, or extracted PDF text.

Speech dictation uses the browser's Web Speech Recognition API when available. It transcribes into the message field; the user can review or edit the text before sending. Dalil does not upload a recording to its backend. The browser or operating-system speech provider may process audio according to its own implementation and privacy settings. Unsupported browsers, denied permission, and empty recognition results leave the normal text-entry path available.

## Run locally

### Prerequisites

- Python 3.13 was used in the recorded development environment.
- Ollama installed and running locally.
- The configured chat model installed in Ollama; the example is `qwen3.8:27b`.
- Local files for the configured `intfloat/multilingual-e5-base` embedding revision. The embedding configuration uses local-files-only mode.
- Adequate memory and disk for the chat model, embedding model, source documents, and vector store.
- Node.js/npm only if frontend vendor dependencies must be restored or checked; Node is not required to serve the application.

### 1. Check Python, Ollama, and model availability

From PowerShell:

```powershell
python --version
ollama --version
ollama list
ollama ps
```

`ollama list` shows installed models; `ollama ps` shows models currently loaded. Make sure `MODEL_NAME` matches an installed model tag.

### 2. Create and activate a virtual environment

```powershell
py -3.13 -m venv .venv
.\.venv\Scripts\Activate.ps1
```

If PowerShell blocks activation, use the approved local policy for your machine or invoke `.venv\Scripts\python.exe` directly.

### 3. Install dependencies and configure local settings

```powershell
python -m pip install --upgrade pip
python -m pip install -r requirements-dev.txt
python -m pip check
Copy-Item .env.example .env
```

Edit `.env` only when local settings differ. Keep `.env` out of Git. For a smaller runtime-only install, use `requirements.txt`; notebook and test tooling is in `requirements-dev.txt`.

### 4. Start Dalil

Start Ollama first, then run the web app from the repository root:

```powershell
python -m uvicorn app.web.main:app --host 127.0.0.1 --port 8000
```

Open **http://127.0.0.1:8000**. Stop the server with `Ctrl+C` in its terminal. This is a local-development command and intentionally binds to loopback.

### 5. Check health and readiness

Open a second PowerShell window:

```powershell
Invoke-RestMethod 'http://127.0.0.1:8000/api/health'
Invoke-RestMethod 'http://127.0.0.1:8000/api/ready'
```

Health is web-process liveness. Readiness checks the configured model runtime. A successful `/api/health` response does not prove that Ollama can answer a generation request.

### 6. Run ingestion and evaluation tools

Inspect the available ingestion options:

```powershell
python -m app.ingestion.cli --help
```

Run evaluation tests and the saved evaluation workflow:

```powershell
python -m pytest tests/evaluation -q
python -m app.evaluation.run
```

The saved retrieval evaluation consumes its frozen dataset and stored retrieval output; it does not necessarily rerun embedding, indexing, or generation. Real-Ollama smoke tests require Ollama and the configured model to be available.

---

## Project structure

```text
.
├── app/
│   ├── chunking/                 # Markdown-aware chunk models and chunking strategies
│   ├── context/                  # Token counting and context-window management
│   ├── embeddings/               # E5 config, local model loading, and vector encoding
│   ├── evaluation/               # Frozen dataset loading, metrics, evaluators, and reports
│   ├── ingestion/                # File discovery, extraction, schemas, hashes, and JSONL pipeline
│   ├── rag/                      # Grounded answer models, context, prompts, generation, validation
│   ├── retrieval/                # Query encoding and ranked semantic search
│   ├── runtime/                  # Runtime contracts, exceptions, and Ollama adapter
│   ├── services/                 # Conversation and grounded-answer orchestration
│   ├── vector_store/             # ChromaDB connection, metadata mapping, and indexing
│   ├── web/                      # FastAPI routes, lifecycle, sessions, and API schemas
│   ├── citation_validator.py     # Validates response citations against retrieved evidence
│   ├── cli.py                    # Local assistant CLI and shared runtime service factory
│   ├── config.py                 # Validated runtime/web configuration and environment loading
│   ├── context_builder.py        # Builds bounded context from conversation/evidence inputs
│   ├── conversation.py           # Message history, system prompt, and conversation operations
│   ├── generator.py              # Generation result handling
│   ├── prompt_builder.py         # Builds typed generation requests from conversation messages
│   ├── schemas.py                # Generation and stream request/result contracts
│   └── structured_output.py      # JSON parsing and schema/Pydantic response validation
├── assets/
│   ├── tokenizers/               # Local tokenizer assets used by token-aware components
│   ├── DALIL.png                 # Project logo/hero image used at the top of this README
│   └── dalil-demo-en.mp4         # English product demo video
├── chroma/                       # Checked-in/local ChromaDB database directory, if present
├── data/
│   ├── evaluation/               # Frozen evaluation dataset and case definitions
│   ├── experiments/              # Controlled experiment inputs and fixtures
│   ├── knowledge_base/           # Raw/processed document and embedding artifacts
│   ├── engineering_observations.json # Recorded implementation/measurement observations
│   ├── final_summary.md          # Project summary source
├── docs/
│   ├── README_01_Document_Loading_and_Text_Extraction.md # Ingestion guide
│   ├── README_02_text_chunking.md                      # Chunking guide
│   ├── README_03_embeddings_and_vector_database.md    # Embedding/index guide
│   ├── README_04_semantic_retrieval.md                # Retrieval guide
│   ├── README_05_grounded_answer_generation.md        # Grounded answer guide
│   └── README_06_RAG_Evaluation.md                    # Evaluation/integration guide
├── frontend/
│   ├── app.js                     # Browser API/state/rendering logic
│   ├── dalil-hero.png             # In-app Dalil illustration
│   ├── index.html                 # Arabic RTL web shell and accessible controls
│   └── styles.css                 # Theme, layout, responsive states, and message formatting
├── knowledge base/
│   ├── raw/                       # Source documents for ingestion
│   ├── HADOTA README.md           # Historical host-application reference
│   └── README_knowledge_base.md   # Knowledge base overview
├── notebooks/
│   ├── data/experiments/day1_fixtures/ # Small controlled ingestion fixtures
│   ├── 01_document_loading_and_text_extraction.ipynb
│   ├── 02_text_chunking.ipynb
│   ├── 03_embeddings_and_vector_database.ipynb
│   ├── 04_semantic_retrieval.ipynb
│   ├── 05_grounded_answer_generation.ipynb
│   ├── 06_rag_evaluation_and_hadota_integration.ipynb
│   └── README_notebooks.md        # Notebook-by-notebook roadmap
├── reports/
│   ├── section_6/                 # Saved retrieval/evaluation outputs
│   ├── 1_ingestion_report.json    # Recorded ingestion report
│   ├── 3_embedding_report.json    # Embedding/index experiment report
│   └── chunking_comparison.json   # Recorded chunking comparison data
├── tests/
│   ├── chunking/                  # Chunking tests
│   ├── embeddings/                # Embedding tests
│   ├── evaluation/                # Dataset, metric, and evaluation tests
│   ├── ingestion/                 # Discovery, extraction, schema, and pipeline tests
│   ├── rag/                       # Grounding, citation, and abstention tests
│   ├── retrieval/                 # Query and retrieval tests
│   ├── vector_store/              # Chroma, indexer, metadata, and config tests
│   ├── test_web_api.py            # API acceptance and response behavior
│   ├── test_web_sessions.py       # Session ownership, expiry, and lifecycle
│   └── README_tests.md            # Test layout and running guidance
├── .gitignore
├── LICENSE
├── README.md
├── env.example
├── requirements-dev.txt
└── requirements.txt
```

Generated databases, model snapshots, evaluation outputs, and local assets can differ between checkouts. Confirm the actual repository tree before treating optional files as present.

---

## Configuration reference

`app/config.py` validates the runtime and web settings. `env.example` shows the local template; operating-system environment variables override `.env` values.

| Variable | Default | Purpose |
|---|---:|---|
| `OLLAMA_HOST` | `http://127.0.0.1:11434` | Ollama base URL; API paths are added by the runtime adapter. |
| `MODEL_NAME` | `qwen3.8:27b` | Installed local chat model tag. |
| `RUNTIME_PROVIDER` | `ollama` | Selects `ollama` for local inference or `groq` for hosted inference. |
| `GROQ_BASE_URL` | Groq API URL | OpenAI-compatible hosted API endpoint. |
| `GROQ_API_KEY` | unset | Server-side secret; required for Groq and must be configured as a Vercel secret. |
| `GROQ_MODEL_NAME` | `qwen/qwen3.8-27b` | Groq model identifier, independent of the local Ollama model tag. |
| `REQUEST_TIMEOUT_SECONDS` | `120` | Runtime HTTP timeout. |
| `KEEP_ALIVE` | `5m` | Ollama model retention hint. |
| `THINK` | `false` | Thinking option where supported. |
| `NUM_CTX` | `4096` | Configured context window. |
| `MAX_NEW_TOKENS` | `2048` | Default output budget. The web route automatically requests continuation when a response hits the generation limit, up to three additional generations; larger budgets may increase latency and quota use. |
| `TEMPERATURE` | `0.0` | Generation sampling temperature. |
| `TOP_K` | unset | Optional top-k sampling setting. |
| `TOP_P` | unset | Optional top-p sampling setting. |
| `SEED` | unset | Optional generation seed. |
| `PUBLIC_MODE` | `false` | Enables stricter public configuration validation; local mode is default. |
| `COOKIE_SECURE` | `false` | Secure transport setting required by public-mode validation; hosted tab sessions use an opaque session header. |
| `ALLOWED_ORIGINS` | empty | HTTPS origins required in public mode; same-origin requests are also accepted automatically. |
| `MAX_REQUEST_BODY_BYTES` | `4194304` | Maximum HTTP body size. Keep at or below 4 MiB on Vercel to stay within its 4.5 MB function payload limit. |
| `MAX_MESSAGE_CHARS` | `4000` | Maximum user message size. |
| `MAX_ACTIVE_SESSIONS` | `25` | Maximum active anonymous sessions. |
| `MAX_CONVERSATIONS_PER_SESSION` | `5` | Maximum conversations for one session. |
| `SESSION_IDLE_TTL_SECONDS` | `900` | Idle session expiry. |
| `SESSION_ABSOLUTE_TTL_SECONDS` | `14400` | Maximum session lifetime. |
| `SESSION_RATE_LIMIT_REQUESTS` | `10` | Requests per session rate window. |
| `SESSION_RATE_LIMIT_WINDOW_SECONDS` | `60` | Per-session rate window. |
| `GLOBAL_GENERATION_RATE_LIMIT_REQUESTS` | `20` | Process-wide requests per rate window. |
| `GLOBAL_GENERATION_RATE_LIMIT_WINDOW_SECONDS` | `60` | Process-wide rate window. |
| `MAX_ACTIVE_GENERATIONS` | `1` | Single active local model generation. |

The embedding model and vector-store settings are separately defined in `app/embeddings/config.py` and `app/vector_store/config.py`: model ID/revision, vector dimension, sequence length, query/passage prefixes, local-files-only loading, device, persistent directory, collection name, cosine metric, and telemetry behavior. They are not configurable through the runtime `.env` mapping in the documented setup.

Public mode validates HTTPS origins, secure transport settings, and bounded session, message, rate, request, and generation settings. The Vercel entry point is `vercel.json`. Public conversations use Upstash Redis and a per-tab opaque token; local mode uses the in-memory session manager and an HTTP-only cookie. Public history remains temporary and expires automatically.

---

## Known limitations and deliberately deferred work

- **Small evaluation corpus:** six documents and 228 original chunks are not representative of every domain or collection size.
- **No scanned-PDF OCR:** the documented extractor handles native/selectable PDF text only.
- **Retrieval is not truth verification:** nearest-neighbor ranking only selects candidates; answer support must be evaluated against source content.
- **Selected-case answer review:** groundedness and citation reviews cover selected cases and are not aggregate generation scores over the entire dataset.
- **Small abstention sample:** two reviewed examples do not establish a general abstention rate.
- **Local performance only:** timing was measured on one Windows laptop/model configuration and is not a latency/throughput guarantee.
- **Temporary chat history:** local sessions are in-memory; hosted sessions use TTL-backed Upstash storage. There is no account system or permanent history.
- **No browser streaming:** the browser waits for complete request/response results even though lower-level runtime/service streaming exists.
- **Local model requirements:** quality, compatibility, memory use, and speed depend on the installed Ollama model and hardware.
- **No production certification:** the public demo is not independently penetration-tested or covered by an uptime guarantee.
- **One active generation by default:** concurrent work is deliberately bounded for the local model.
- **Artifacts can diverge:** a custom database-only record does not automatically become part of the canonical chunk/embedding artifacts; index integrity checks can reject unexpected records.

### Explicitly outside this project closeout

- Cloud deployment or public sharing through a tunnel.
- Exposing Ollama port `11434` to external users.
- Browser SSE/fetch streaming and a full streaming cancellation/error matrix.
- Large-scale multi-user or latency/throughput benchmarking.
- Durable account-based conversation storage and multi-instance shared session state.
- OCR for scanned PDFs, cross-encoder reranking, or a hybrid BM25/vector search system.

---

## Engineering takeaways

1. **RAG quality starts before generation.** Extraction, structure, chunking, metadata, and embedding compatibility all affect the evidence a model sees.
2. **Traceability must survive every stage.** Document IDs, page numbers, section paths, and chunk metadata make a source citation possible after retrieval.
3. **Query and passage encoding have distinct roles.** E5 prefixes and the pinned model revision are part of the indexing/retrieval contract.
4. **A vector score is not an answer.** Retrieval chooses candidates; grounded generation and citation validation determine whether an answer can be supported.
5. **Abstention is a normal result.** A knowledge assistant should expose when its indexed evidence does not support an answer.
6. **Mode boundaries matter.** General Chat and Document QA have different sources of authority and should not be presented as the same capability.
7. **Tests need evidence labels too.** Mocked tests, real model calls, saved metric runs, and manual UI checks establish different things.
8. **Local-first still needs resource controls.** A model on one machine can be overwhelmed; size limits, session caps, rate windows, and a generation slot bound work.
9. **A citation makes an answer inspectable, not automatically true.** Users still need to evaluate the source and its currency.

---

## Documentation index

| Resource | Description |
|---|---|
| [`notebooks/README_notebooks.md`](notebooks/README_notebooks.md) | Summary of each of the six notebooks and recommended reading order. |
| [`docs/README_01_Document_Loading_and_Text_Extraction.md`](docs/README_01_Document_Loading_and_Text_Extraction.md) | Discovery, file safety, extraction, schemas, hashes, and JSONL persistence. |
| [`docs/README_02_text_chunking.md`](docs/README_02_text_chunking.md) | Document structure, chunk configuration, records, and chunk validation. |
| [`docs/README_03_embeddings_and_vector_database.md`](docs/README_03_embeddings_and_vector_database.md) | E5 configuration, embedding artifacts, ChromaDB indexing, and integrity checks. |
| [`docs/README_04_semantic_retrieval.md`](docs/README_04_semantic_retrieval.md) | Query encoding, vector search, ranking, result contracts, and retrieval experiments. |
| [`docs/README_05_grounded_answer_generation.md`](docs/README_05_grounded_answer_generation.md) | Evidence context, grounded prompts, answer schemas, citations, and abstention. |
| [`docs/README_06_RAG_Evaluation.md`](docs/README_06_RAG_Evaluation.md) | Frozen dataset, retrieval metrics, selected answer reviews, integration, and limitations. |
| [`docs/README_knowledge_base.md`](docs/README_knowledge_base.md) | How the full local knowledge base is assembled and used. |
| [`tests/README_tests.md`](tests/README_tests.md) | Test layout and testing guidance. |

---

## 👨‍💻 About the Author

<div align="center">

# Mahmoud Morsy

### AI Engineer | LLM Applications | Machine Learning

*Building practical AI systems from model experimentation to reliable, user-facing applications.*

<br>

<a href="https://github.com/morsycoo">
  <img src="https://img.shields.io/badge/GitHub-morsycoo-181717?style=for-the-badge&logo=github&logoColor=white" alt="GitHub profile">
</a>
<a href="https://www.linkedin.com/in/morsycoo">
  <img src="https://img.shields.io/badge/LinkedIn-Connect-0A66C2?style=for-the-badge&logo=linkedin&logoColor=white" alt="LinkedIn profile">
</a>

</div>

### 🧠 Areas of Interest

| Area | Focus |
|---|---|
| **Large Language Models** | Local inference, RAG, prompt engineering, structured generation, and evaluation. |
| **AI Engineering** | Application architecture, APIs, reliability, testing, and user-facing AI systems. |
| **Machine Learning & Deep Learning** | Model experimentation, evaluation, and performance analysis. |
| **Natural Language Processing** | Text processing, tokenization, multilingual models, and document understanding. |
| **MLOps & Deployment** | Reproducibility, runtime configuration, optimization, and deployment workflows. |
| **Data Science** | Data analysis, experimentation, and evidence-driven decisions. |

### 🚀 Engineering Philosophy

I focus on understanding how AI products work beyond the model itself: how data is processed, how retrieval and inference are performed, how services communicate, and how the system is verified. Dalil brings those parts together in a local knowledge assistant whose document answers can be traced back to indexed sources.

### 🤝 Let's Connect

For AI engineering, LLM applications, open-source projects, or technical collaboration, connect through [GitHub](https://github.com/morsycoo) or [LinkedIn](https://www.linkedin.com/in/morsycoo). The GitHub profile also serves as the project portfolio linked in the HADOTA README.

---

## License

Dalil is released under the [MIT License](LICENSE).

<div align="center">

# ⭐ Thank You for Visiting ⭐

**دليل — المعرفة المحلية تبدأ بسؤال، والإجابة الجيدة تعرف طريقها إلى المصدر.**

If this repository helped you learn something or inspired your own project, consider giving it a ⭐ on GitHub.

</div>


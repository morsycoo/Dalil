<div align="center">

# دليل | DALIL
### Your local knowledge assistant — answers grounded in your documents

<img src="assets/dalil-welcome.png" alt="Dalil local knowledge assistant welcome screen" width="900">

<p>
  <a href="https://github.com/morsycoo/Dalil"><img alt="Project" src="https://img.shields.io/badge/Project-Dalil-102b3a?style=for-the-badge&logo=github&logoColor=white"></a>
  <img alt="Python 3.13" src="https://img.shields.io/badge/Python-3.13-3776AB?style=for-the-badge&logo=python&logoColor=white">
  <img alt="FastAPI" src="https://img.shields.io/badge/FastAPI-API-009688?style=for-the-badge&logo=fastapi&logoColor=white">
  <img alt="Ollama" src="https://img.shields.io/badge/Ollama-Local%20Inference-black?style=for-the-badge">
  <img alt="ChromaDB" src="https://img.shields.io/badge/ChromaDB-Vector%20Search-5B4BDB?style=for-the-badge">
</p>

<p>
  <a href="#watch-the-demo">Watch the Demo</a> ·
  <a href="#what-is-dalil">What Is Dalil?</a> ·
  <a href="#how-document-qa-works">How It Works</a> ·
  <a href="#the-six-stage-engineering-journey">Engineering Journey</a> ·
  <a href="#evaluation-evidence">Evaluation</a> ·
  <a href="#run-locally">Run Locally</a>
</p>
</div>

---

## What is Dalil?

**Dalil (دليل)** means *guide* in Arabic. Dalil is a local knowledge assistant built to help people ask questions and trace document-based answers back to their sources.

Dalil brings two experiences together in one local web application:

| Mode | What it does | Where its answer comes from |
|---|---|---|
| **General Chat** | Open-ended conversation with the configured local language model. | The model's general learned knowledge and the conversation context. |
| **Ask Your Documents** | Searches the indexed knowledge base, then answers using retrieved passages as evidence. | The local document corpus; supported answers can show source files and sections. |

The two modes are intentionally distinct. General Chat is not restricted to the indexed documents. Document QA is designed to stay grounded in retrieved evidence and can report `insufficient_evidence` when the available sources do not support an answer.

Dalil is integrated with **HADOTA (حَدُّوتَة)**, an earlier Arabic-first local chat application. HADOTA is the host application; Dalil is the knowledge assistant and RAG project presented here.

## Watch the demo

<div align="center">
  <a href="assets/dalil-demo-en.mp4">
    <img src="assets/dalil-general-chat-en.png" alt="Watch the Dalil English demo video" width="820">
  </a>
  <p><strong>▶ Watch Dalil answer questions in General Chat and Document QA</strong></p>
</div>

### Screenshots

<table>
  <tr>
    <td align="center" width="50%">
      <strong>01 · Welcome</strong><br>
      <sub>The local assistant landing screen and suggested questions.</sub><br><br>
      <img src="assets/dalil-welcome.png" alt="Dalil welcome screen" width="100%">
    </td>
    <td align="center" width="50%">
      <strong>02 · General Chat</strong><br>
      <sub>Open-ended chat with Dalil's local assistant persona.</sub><br><br>
      <img src="assets/dalil-general-chat-en.png" alt="Dalil General Chat in English" width="100%">
    </td>
  </tr>
  <tr>
    <td align="center">
      <strong>03 · A cited Document QA answer</strong><br>
      <sub>Relevant evidence, readable Markdown, and a source the user can inspect.</sub><br><br>
      <img src="assets/dalil-document-qa-citations-en.png" alt="Dalil answer grounded in project documents with a citation" width="100%">
    </td>
    <td align="center">
      <strong>04 · An honest evidence gap</strong><br>
      <sub>Dalil explains when the indexed documents do not support an answer.</sub><br><br>
      <img src="assets/dalil-document-qa-abstention-en.png" alt="Dalil reports insufficient evidence to answer" width="100%">
    </td>
  </tr>
</table>

Arabic interface examples: [General Chat](assets/dalil-general-chat.png), [cited answer](assets/dalil-document-qa-citations.png), and [insufficient evidence](assets/dalil-document-qa-abstention.png).

## Why build Dalil?

A language model can generate fluent text without knowing what is in a particular project folder, manual, or private collection. Dalil explores a more traceable workflow: prepare a local corpus, retrieve relevant passages for a question, give those passages to the model as evidence, and return source information with the answer.

The project treats the full system as an engineering problem, not only a prompt. It covers document extraction, chunk boundaries, multilingual embeddings, vector storage, retrieval, evidence budgeting, answer validation, citations, abstention, session handling, frontend behavior, and evaluation.

### Product principles

- **Local-first:** inference and document search are configured for the user's local environment.
- **Source-aware:** document-grounded answers can expose the file and section behind the evidence.
- **Clear about uncertainty:** missing evidence is a valid result, not a reason to invent a citation.
- **Two separate modes:** general conversation and document-grounded question answering have different jobs.
- **Inspectable:** notebooks, implementation guides, evaluation data, and recorded reports explain how the system was built.

## How Document QA works

```mermaid
flowchart LR
    Q[User question] --> QE[Prepare query with E5 query prefix]
    QE --> E[Encode query as a vector]
    E --> VS[Search persistent ChromaDB collection]
    VS --> R[Ranked passages and source metadata]
    R --> C[Select evidence within context budget]
    C --> P[Build grounded prompt]
    P --> L[Generate with local Ollama model]
    L --> V[Validate answer status and citation references]
    V --> A[Answer with sources]
    V -->|Evidence insufficient| S[Abstain with an evidence-gap response]
```

### From source file to cited answer

1. **Discover and extract.** Read supported local documents and preserve document/page identity.
2. **Chunk with provenance.** Split content into passages while carrying section, page, and source-position metadata.
3. **Embed and index.** Create vectors for passages and store them with their text and metadata in ChromaDB.
4. **Encode the question.** Prepare the query using the embedding model's query format and create a compatible vector.
5. **Retrieve evidence.** Rank semantically similar passages and select evidence for the model context.
6. **Generate and validate.** Ask the local model to answer from supplied evidence, then validate answer status and evidence/citation relationships.
7. **Present the result.** Render a formatted answer and source details, or clearly report that evidence is insufficient.

Retrieval returns candidate passages; it does not itself prove that a final answer is correct. Grounding, answer validation, and source display are separate parts of the pipeline.

## Architecture

```mermaid
flowchart TB
    Browser[Browser UI<br/>HTML · CSS · JavaScript]
    API[FastAPI web application]
    Session[Anonymous in-memory sessions<br/>conversation ownership · limits]
    Mode{Selected mode}
    General[General Chat service]
    RAG[Document QA service]
    Retriever[Query encoder + semantic retriever]
    Chroma[(Persistent ChromaDB<br/>chunks · vectors · metadata)]
    Evidence[Evidence context + grounded prompt]
    Runtime[Ollama runtime adapter]
    Model[Local Qwen model]

    Browser <--> API
    API --> Session --> Mode
    Mode -->|General Chat| General
    Mode -->|Ask Your Documents| RAG
    RAG --> Retriever --> Chroma
    Chroma --> Retriever
    Retriever --> Evidence --> Runtime
    General --> Runtime --> Model
    Model --> Runtime
    Runtime --> General
    Runtime --> Evidence
    Evidence --> RAG --> API
    General --> API
```

### Component responsibilities

| Component | Responsibility |
|---|---|
| `frontend/` | Chat interface, mode selection, Markdown rendering, conversation navigation, source cards, and responsive presentation. |
| `app/web/` | FastAPI routes, application lifecycle, request validation, session-aware API operations, and mode dispatch. |
| `app/web/sessions.py` | Anonymous session ownership, in-memory conversation registry, expiry, locks, and resource limits. |
| `app/ingestion/` | Safe discovery, text extraction, record validation, source/content hashing, duplicate detection, and JSONL persistence. |
| `app/chunking/` | Markdown-aware chunking and traceable chunk records. |
| `app/embeddings/` | Pinned embedding configuration, local model loading, E5 query/passage preparation, and vector validation. |
| `app/vector_store/` | Persistent ChromaDB access, chunk metadata mapping, corpus/artifact validation, and indexing. |
| `app/retrieval/` | Query encoding and ranked semantic retrieval. |
| `app/services/` | Conversation, generation, context management, and answer orchestration. |
| `app/runtime/` | Provider boundary for local Ollama requests, result normalization, streaming primitives, and runtime failures. |
| `notebooks/` | Six-stage experiments from extraction through RAG evaluation and application integration. |
| `docs/` | Detailed guides for each engineering stage. |

### Request and privacy boundaries

- The documented local launch binds the web application to `127.0.0.1:8000`.
- FastAPI serves the web UI and API on the same origin; the browser does not call Ollama directly.
- Ollama normally serves the local inference API on port `11434`.
- Sessions and conversations are anonymous and held in process memory. They are temporary, not durable account histories.
- The web chat uses a non-streaming request/response flow. Lower runtime layers include streaming support; browser token streaming is not claimed here.
- Local-first describes the intended architecture. It is not a guarantee that every installation, model, document, or configuration is private or secure by default.

## The six-stage engineering journey

The project is documented as a sequence of six notebooks. Each stage produces a foundation for the next one.

| Stage | Notebook | Engineering question | Resulting capability |
|---:|---|---|---|
| 01 | [`01_document_loading_and_text_extraction.ipynb`](notebooks/01_document_loading_and_text_extraction.ipynb) | How do we discover source files and extract their contents without losing provenance? | Validated document and page records for TXT, Markdown, and native-text PDF sources. |
| 02 | [`02_text_chunking.ipynb`](notebooks/02_text_chunking.ipynb) | How should long documents be split into useful passages? | Bounded chunk records with source links and structural metadata. |
| 03 | [`03_embeddings_and_vector_database.ipynb`](notebooks/03_embeddings_and_vector_database.ipynb) | How do we represent passages and make them searchable? | Validated multilingual embeddings and a persistent ChromaDB collection. |
| 04 | [`04_semantic_retrieval.ipynb`](notebooks/04_semantic_retrieval.ipynb) | Can a natural-language question retrieve relevant passages? | Query encoding, ranked search results, distances, and source metadata. |
| 05 | [`05_grounded_answer_generation.ipynb`](notebooks/05_grounded_answer_generation.ipynb) | How can retrieved passages support answers and citations? | Evidence-aware generation, result validation, citations, and insufficient-evidence handling. |
| 06 | [`06_rag_evaluation_and_hadota_integration.ipynb`](notebooks/06_rag_evaluation_and_hadota_integration.ipynb) | How do we measure the system and make it usable in the chat app? | Frozen evaluation, selected answer reviews, and a separate Document QA mode in HADOTA. |

For detailed notebook summaries, see [README_notebooks.md](notebooks/README_notebooks.md). Implementation guides are listed in the [documentation index](#documentation).

## Knowledge base and retrieval configuration

The recorded baseline uses the following embedding and vector-store configuration:

| Setting | Recorded value |
|---|---|
| Embedding model | `intfloat/multilingual-e5-base` |
| Pinned model revision | `ea6fe3baa7f6bfe27fbc99fde19d01b3e2bca610` |
| Embedding dimension | `768` |
| Maximum sequence length | `512` tokens |
| Passage prefix | `passage: ` |
| Query prefix | `query: ` |
| Vector normalization | Enabled |
| Vector-store engine | ChromaDB persistent client |
| Distance metric | Cosine |
| Collection identifier | `hadota_chunks_e5_base_v1` |

The collection name preserves the historical HADOTA prefix. The recorded baseline corpus contains six source documents and 228 chunks. A later local development database received one additional Dalil identity record (229 records); that database-only addition was not in the original chunk and embedding artifacts. The counts refer to different snapshots and should not be conflated.

The documented ingestion pipeline supports `.txt`, `.md`, and native-text `.pdf` files, with a 25 MiB default maximum file size. PDF extraction is not OCR: image-only scanned pages may have no extractable text. The output of extraction and chunking is persisted under `data/knowledge_base/processed/`; the local ChromaDB files live under `data/knowledge_base/vector_store/chroma/`.

## Evaluation evidence

The evaluation guide records a frozen multilingual dataset with 25 cases: 12 direct-answerable, 6 multi-chunk, 4 unanswerable, and 3 weak-match. The saved retrieval evaluation scored 24 answerable query variants and reused a recorded retrieval run rather than rebuilding or re-querying the index.

| K | Hit rate | Precision | Recall | MRR | nDCG |
|---:|---:|---:|---:|---:|---:|
| 1 | 54.17% | 54.17% | 43.06% | 54.17% | 54.17% |
| 3 | 91.67% | 37.50% | 81.25% | 72.22% | 71.27% |
| 5 | 91.67% | 24.17% | 85.42% | 72.22% | 73.24% |
| 10 | 100.00% | 14.17% | 97.92% | 73.23% | 77.65% |

These metrics describe the frozen dataset and saved run. Selected answer/citation reviews and the recorded two-case abstention sample are small case studies, not full-corpus quality guarantees. The evaluation guide also records local Windows performance observations; those timings depend on machine, model, runtime placement, and system load.

The guide reports a historical full test run of 909 passing tests and 28 ChromaDB deprecation warnings. This is a recorded result for that run, not a claim that the current checkout has just been tested. See [`docs/README_06_RAG_Evaluation.md`](docs/README_06_RAG_Evaluation.md) for methodology, artifact inventory, saved reports, commands, and caveats.

## Run locally

### Prerequisites

- Python 3.13 was used in the recorded Windows development environment.
- Ollama installed and running locally.
- The configured chat model installed in Ollama. The example is `qwen3.8:27b`; use the exact model tag installed on your machine.
- Enough local memory and disk for the language model, embedding model, corpus, and vector store.
- For embeddings and retrieval, the configured multilingual E5 model files must be available locally; the embedding configuration uses local-files-only mode.

### Install

From PowerShell at the repository root:

```powershell
py -3.13 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
python -m pip install -r requirements-dev.txt
Copy-Item .env.example .env
```

Edit `.env` only if your Ollama host, model name, or local runtime settings differ. `.env` is for machine-local overrides and should not be committed.

### Start the application

Make sure Ollama is running and the model from `MODEL_NAME` is installed, then run:

```powershell
python -m uvicorn app.web.main:app --host 127.0.0.1 --port 8000
```

Open [http://127.0.0.1:8000](http://127.0.0.1:8000). Stop the server with `Ctrl+C` in its terminal. The loopback bind is for local development; it is not a public deployment configuration.

### Check runtime readiness

In another PowerShell window:

```powershell
Invoke-RestMethod 'http://127.0.0.1:8000/api/health'
Invoke-RestMethod 'http://127.0.0.1:8000/api/ready'
```

`/api/health` checks web-process liveness. `/api/ready` checks whether the configured runtime is available. A live web process does not by itself prove that model generation will succeed.

## Configuration reference

The complete example is in [`env.example`](env.example). Settings are validated by `app/config.py`; operating-system environment variables take precedence over `.env` values.

| Variable | Default | Purpose |
|---|---:|---|
| `OLLAMA_HOST` | `http://127.0.0.1:11434` | Ollama base URL. |
| `MODEL_NAME` | `qwen3.8:27b` | Local chat model identifier. |
| `REQUEST_TIMEOUT_SECONDS` | `120` | Runtime request timeout. |
| `KEEP_ALIVE` | `5m` | Ollama model retention hint. |
| `THINK` | `false` | Thinking option where supported by the selected model/runtime. |
| `NUM_CTX` | `4096` | Context window setting. |
| `MAX_NEW_TOKENS` | `512` | Maximum generated token budget. |
| `TEMPERATURE` | `0.0` | Generation temperature. |
| `PUBLIC_MODE` | `false` | Enables stricter public-mode validation; leave disabled for local use. |
| `COOKIE_SECURE` | `false` | Local HTTP cookie setting; public mode requires secure cookies. |
| `ALLOWED_ORIGINS` | empty | Exact allowed origins; public mode requires valid HTTPS origins. |
| `MAX_REQUEST_BODY_BYTES` | `65536` | Request-body size cap. |
| `MAX_MESSAGE_CHARS` | `4000` | Maximum message length. |
| `MAX_ACTIVE_SESSIONS` | `25` | In-memory session cap. |
| `MAX_CONVERSATIONS_PER_SESSION` | `5` | Per-session conversation cap. |
| `SESSION_IDLE_TTL_SECONDS` | `900` | Idle session lifetime. |
| `SESSION_ABSOLUTE_TTL_SECONDS` | `14400` | Maximum session lifetime. |
| `SESSION_RATE_LIMIT_REQUESTS` | `10` per `60s` | Per-session generation request limit. |
| `GLOBAL_GENERATION_RATE_LIMIT_REQUESTS` | `20` per `60s` | Process-wide generation request limit. |
| `MAX_ACTIVE_GENERATIONS` | `1` | Simultaneous generation limit. |

The embedding and ChromaDB configuration is currently defined in Python configuration models, not in the `.env` settings shown above. Public mode is not a one-switch deployment feature: HTTPS, origin controls, secure cookies, and bounded resource settings are required, and the complete external deployment path is outside this project's local closeout.

## Add documents and rebuild the knowledge base

Put source documents in the configured raw knowledge-base folder. Inspect ingestion flags before running:

```powershell
python -m app.ingestion.cli --help
```

Ingestion, chunking, embedding generation, and vector indexing are separate steps. The notebooks explain their inputs and outputs. Before rebuilding or replacing the local ChromaDB collection, preserve a backup of the local vector store and check that the processed corpus and embedding manifest correspond to one another. The indexer validates chunk IDs, embedding shape and alignment, model metadata, artifact hashes, and collection state before and during indexing.

## API route map

The web application serves its UI and API on one origin. Current route decorators in `app/web/main.py` define the canonical API.

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/api/health` | Web-process liveness. |
| `GET` | `/api/ready` | Runtime readiness. |
| `POST` | `/api/session` | Create or retrieve the caller's anonymous session. |
| `POST` | `/api/session/close` | Best-effort browser-close signal. |
| `DELETE` | `/api/session` | End the session and clear its conversations. |
| `POST` | `/api/conversations` | Create a conversation. |
| `GET` | `/api/conversations` | List conversations in the current session. |
| `GET` | `/api/conversations/{conversation_id}` | Load an owned conversation. |
| `DELETE` | `/api/conversations/{conversation_id}` | Delete an owned conversation. |
| `POST` | `/api/conversations/{conversation_id}/messages` | Send a General Chat or Document QA message. |
| `POST` | `/api/conversations/{conversation_id}/continue` | Continue an incomplete generation when supported. |

The server verifies conversation ownership against the anonymous session. Frontend-only title edits and pins are convenience features; they do not create durable server-side user accounts or saved history.

## Reliability and resource controls

The local web layer includes explicit bounds and failure behavior:

- Request-body and message-length limits.
- Anonymous session and per-session conversation caps.
- Idle and absolute session expiration.
- Per-session and process-wide generation rate limits.
- A single active generation slot by default.
- Per-conversation operation coordination and busy-response handling.
- Safe error responses and separate liveness/readiness routes.
- Retry/continuation behavior that accounts for incomplete generations and conversation navigation.
- Local Markdown rendering through a marked parser with DOMPurify sanitization when vendor assets are available.

These controls improve predictable local operation; they are not a penetration test, public deployment design, or security certification.

## Tests and verification

Install development dependencies, then run from the repository root:

```powershell
python -m pytest tests -q
```

Run the saved RAG evaluation workflow and focused evaluation tests:

```powershell
python -m pytest tests/evaluation -q
python -m app.evaluation.run
```

Check dependency consistency:

```powershell
python -m pip check
```

Tests that call real Ollama require the runtime and configured model to be running. Saved retrieval evaluation consumes recorded inputs; it does not necessarily rerun model generation or indexing. Keep automated mock results, real-model smoke results, saved evaluation metrics, and manual browser observations separate when reporting verification.

## Repository map

```text
.
├── app/
│   ├── chunking/       # Structure-aware passage creation
│   ├── embeddings/     # E5 model configuration and encoding
│   ├── ingestion/      # Source discovery, extraction, and persistence
│   ├── retrieval/      # Query encoding and semantic search
│   ├── runtime/        # Local Ollama adapter and contracts
│   ├── services/       # Conversation and generation orchestration
│   ├── vector_store/   # ChromaDB storage and indexing
│   └── web/            # FastAPI application and session API
├── assets/             # Demo video, screenshots, and tokenizer assets
├── data/               # Processed corpus and evaluation inputs/reports
├── docs/               # Engineering and evaluation guides
├── frontend/           # Browser interface
├── knowledge base/raw/ # Source documents for ingestion
├── notebooks/          # Six pipeline and evaluation notebooks
├── reports/            # Recorded run outputs and evaluation evidence
├── tests/              # Unit, integration, web, and evaluation tests
├── .env.example
├── requirements.txt
└── requirements-dev.txt
```

## Documentation

- [Notebook-by-notebook guide](notebooks/README_notebooks.md)
- [Knowledge-base overview](docs/README_knowledge_base.md)
- [01 · Document loading and text extraction](docs/README_01_Document_Loading_and_Text_Extraction.md)
- [02 · Text chunking](docs/README_02_text_chunking.md)
- [03 · Embeddings and vector database](docs/README_03_embeddings_and_vector_database.md)
- [04 · Semantic retrieval](docs/README_04_semantic_retrieval.md)
- [05 · Grounded answer generation](docs/README_05_grounded_answer_generation.md)
- [06 · RAG evaluation](docs/README_06_RAG_Evaluation.md)

## Limitations and responsible interpretation

- The indexed corpus and frozen evaluation set are small; results may not generalize to a different collection.
- Retrieval quality depends on source quality, chunking, embedding behavior, query formulation, and search configuration.
- A citation shows which indexed source was used; it does not independently verify that source's accuracy or freshness.
- Scanned PDFs need OCR, which is not part of the documented ingestion path.
- General Chat can answer from model knowledge and is not constrained to indexed documents.
- Conversation state is temporary, anonymous, and in memory; it is not cross-device or durable history.
- Model availability, answer quality, and response time depend on the local machine and Ollama configuration.
- Browser chat is non-streaming in the documented implementation.
- No public deployment, production certification, independent security audit, or availability guarantee is claimed.

## Privacy and public sharing

The intended setup is local-only. Do not expose Ollama's port `11434` directly to the public internet. Do not enable public sharing by changing `PUBLIC_MODE` alone. Any future external deployment needs a separate review of network binding, firewall scope, HTTPS, allowed origins, cookies, rate/size/session limits, concurrency, and a tested shutdown path.

Avoid sending passwords, API keys, or sensitive personal/business information in chat. Keep `.env`, local ChromaDB files, model checkpoints, and other machine-specific artifacts out of source control.

## License

Released under the [MIT License](LICENSE).

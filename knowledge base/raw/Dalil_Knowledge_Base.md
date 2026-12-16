# Dalil — Local Knowledge Assistant

## Purpose of this document

This document is a consolidated, source-grounded knowledge record for **Dalil — Local Knowledge Assistant** and its integration with **HADOTA (حَدُّوتَة)**. It is intended to be ingested into Dalil's document knowledge base so that users can ask about the assistant, its architecture, development, evaluation, integration, and limitations.

The document deliberately distinguishes:

- **HADOTA:** the pre-existing Arabic-first local chat application and its engineering history.
- **Dalil:** the local retrieval-augmented document question-answering system.
- **Integration:** the addition of Dalil as a separate Document QA mode inside HADOTA.

A result is marked as a recorded observation when it came from a specific dataset, test run, notebook, or local machine. It should not be generalized beyond that evidence.

---

## 1. Project identity

### 1.1 Dalil

**Name:** Dalil — Local Knowledge Assistant  
**Arabic name:** دليل  
**Purpose:** Answer questions about a defined set of local documents by retrieving relevant evidence, generating a grounded response, and returning source citations. When retrieved evidence is insufficient, the system can abstain with the status `insufficient_evidence`.

Dalil is a local RAG system. RAG means retrieval-augmented generation: the system retrieves document passages relevant to a question and supplies them as evidence for answer generation. Dalil's source citations identify the evidence used for a response; they are intended to let a user trace claims to source documents and sections.

### 1.2 HADOTA

**Name:** HADOTA (حَدُّوتَة), a traditional Egyptian Arabic word meaning a story or tale.  
**Purpose:** An Arabic-first local AI chat application designed for learning, exploring ideas, and conversation.  
**Recorded web stack:** Python 3.13, FastAPI, Uvicorn, HTML, CSS, vanilla JavaScript, and a local Ollama runtime.  
**Recorded model:** `qwen3.8:27b`.

HADOTA existed before Dalil's Document QA integration. HADOTA's General Chat is distinct from Dalil's Document QA mode. Dalil is the chosen project name for the RAG assistant; HADOTA remains the host chat application in the integration described here.

### 1.3 Relationship between the names

- **Dalil** names the document assistant and RAG project.
- **HADOTA** names the existing chat application into which Document QA was integrated.
- **Ollama** is the local model-serving runtime used in recorded local tests; it is not the product name.
- The original project directory and Python package paths may still contain earlier names. A directory name is not necessarily the displayed product name.

---

## 2. What Dalil does

Dalil's Document QA flow accepts a question, searches a local vector collection for relevant document chunks, builds an evidence context, asks a local language model for a grounded response, validates the result, and returns an answer with status and citation metadata.

An answered response can include:

- the natural-language answer;
- status such as `answered`;
- evidence identifiers such as `E1`;
- citations with evidence ID, file name, and section path;
- generation completion metadata where available.

When the retrieved evidence does not support an answer, the service can return `insufficient_evidence`, an explanatory answer, no evidence IDs, and no citations. Abstention is an expected Document QA outcome, not necessarily a runtime failure.

The system's answer is grounded in the indexed corpus. A citation establishes the source attribution used by the system; it does not, by itself, prove that the source document is current or factually correct in the real world.

---

## 3. Project history and engineering journey

The broader work began as a sequence of LLM and application engineering investigations, then developed into a local RAG pipeline and its integration with HADOTA.

### 3.1 Tokenization and LLM fundamentals

The early work studied what a language model receives as input. Notebook experiments encoded and decoded English, Arabic, mixed-language text, code, numbers, punctuation, and longer passages. They inspected tokens, token IDs, vocabulary information, and special tokens, and used educational tensor examples to explain embeddings, positional information, attention, causal masking, hidden states, logits, and autoregressive generation.

Recorded examples showed that token counts vary by tokenizer and input. Token counts should not be estimated reliably from character or word counts alone. The toy Transformer and tensor demonstrations were instructional examples; they were not asserted to be internal Qwen model tensors.

### 3.2 Real generation and decoding

The project sent real bounded generation requests to the local model through Ollama and studied greedy selection, softmax, temperature, top-k, top-p, combined sampling, seeds, stopping conditions, output limits, and generation metadata.

The tested high-level Ollama API exposed generated text and aggregate metadata, not raw Qwen logits. Synthetic logits were used as educational demonstrations and were not presented as actual model outputs. A tokenizer loaded through `Qwen3_5Tokenizer` once reported vocabulary size `248,044`, while the inspected model configuration reported `248,320`; the difference of 276 was recorded but not explained.

### 3.3 Runtime engineering

The local runtime work introduced typed request/result contracts, a runtime interface, and an Ollama adapter using `httpx`. It centralized configuration, normalized runtime metadata and failure types, and integrated conversation state, prompt construction, context-window management, and generation through a service boundary.

The adapter boundary reduces coupling between application behavior and provider-specific HTTP payloads. Mocked tests and real-Ollama smoke tests were kept conceptually separate.

### 3.4 Prompt construction and structured output

The project added JSON-mode and JSON Schema request support, parsing and validation paths, and Pydantic model validation. Invalid structured output is treated as a failed operation and is not committed as a successful assistant answer. Schema validity checks structure and constraints; it does not establish factual correctness.

### 3.5 End-to-end local assistant

The CLI connected runtime configuration, conversation state, context budgeting, prompt building, generation, and response validation. It included interactive operations such as status, statistics, clearing history, streaming mode, JSON mode, and exit. The work emphasized that completion state, history commitment, and failures must have explicit semantics.

### 3.6 Prompt regression and reliability hardening

The regression work used 10 documented cases across 10 categories, while the reviewed default live run selected six cases. Deterministic assertions were distinguished from human semantic review. Incomplete output, output limits, completion reasons, execution failures, and report metadata were reviewed.

A recorded `prompt_006` run reached its configured output limit; a later retest with a higher output budget completed with `done_reason = stop`. These results belong to their respective settings. A regression pass means configured checks passed; it is not a general proof of truth or reasoning ability.

### 3.7 HADOTA local web application

HADOTA evolved into an Arabic-first browser application served with its API by FastAPI on one origin. The recorded browser path is non-streaming: it waits for the completed response, even though lower runtime/service layers support streaming.

The application uses anonymous in-memory sessions and conversation histories. It includes ownership checks, expiration, message and request-body limits, conversation limits, rate limits, locks, a global generation slot, retry handling, rollback, and distinct liveness and readiness endpoints.

---

## 4. Dalil RAG architecture

### 4.1 Retrieval and evidence flow

1. The user submits a question in Document QA mode.
2. The retrieval service encodes the question with the configured embedding model.
3. The vector store returns ranked chunks and source metadata.
4. The evidence-context builder selects and formats retrieved evidence within a token budget.
5. The prompt builder constructs a grounded-generation prompt from the question and evidence.
6. The generation adapter calls the configured local runtime.
7. The grounded-answer service validates answer status, evidence IDs, citations, and evidence membership.
8. The API returns the answer and citation metadata to the client.
9. HADOTA associates the response metadata with the assistant conversation message so it can be rendered and reloaded.

### 4.2 Core components

The RAG implementation is organized in `app/rag/`, `app/retrieval/`, `app/embeddings/`, `app/vector_store/`, and `app/evaluation/`.

Key RAG concepts and component roles:

- **Embedding model/encoder:** converts text into vectors for semantic search.
- **Vector store:** stores chunk vectors and metadata and performs similarity search.
- **Retrieval service:** maps search results into application-level records and validates source metadata.
- **Evidence context builder:** selects evidence and constructs the model context under a token budget.
- **Grounded prompt builder:** instructs the model to answer using supplied evidence.
- **Grounded generator:** calls the configured runtime and returns normalized generation metadata.
- **Grounded answer service:** orchestrates retrieval and generation, validates evidence/citation relationships, and represents abstention.
- **Evaluation package:** loads frozen inputs, computes retrieval and answer-related metrics, and writes machine-readable reports.

### 4.3 Collection and corpus

The recorded Chroma collection is `hadota_chunks_e5_base_v1`. It contained 228 chunk records, matching the processed corpus count during no-reindex verification. Processed corpus metadata identified 6 documents.

The collection name retains the historical HADOTA prefix. This does not mean the product name is HADOTA; it is the existing collection identifier from the development environment. The evaluated source chunk for the `RuntimeInterface` case came from `README_03_Local_Runtime_Engineering.md`, under `Local LLM Runtime Engineering > Project Components > Runtime Interface`.

### 4.4 Evidence and citations

Evidence identifiers such as `E1` are response-level identifiers linked to retrieved chunks. Citation metadata includes `evidence_id`, `file_name`, and `section_path`. The service checks that cited evidence IDs belong to the answer's evidence set and that citations map to retrieved evidence.

Citation metadata was added to HADOTA assistant-message history so it remains associated with the relevant response on conversation reload. The original General Chat response contract remains distinct from the internal grounded-answer result.

---

## 5. HADOTA integration

### 5.1 Two modes

- **General Chat:** the existing HADOTA message route and response behavior.
- **Document QA:** a distinct mode that dispatches to Dalil's grounded-answer service and returns answer status and citations.

The user-facing mode selector offers General Chat and Document QA. General Chat is selected by default. The request includes the message content and selected mode. Retry preserves the original mode. Conversation history restores mode, status, and citation metadata for assistant messages.

### 5.2 Backend integration decisions

- Preserve the existing General Chat route and contract.
- Dispatch Document QA separately through the application service layer.
- Inject the grounded-answer service through application construction rather than building it in route code.
- Reuse existing session ownership, conversation locks, request limits, generation rate limits, global concurrency controls, and rollback behavior.
- Keep citations out of unrelated General Chat responses.
- Treat `insufficient_evidence` as a normal Document QA outcome.
- Map internal retrieval, generation, and citation-validation failures to safe API errors.
- Preserve rollback behavior when generation fails or does not complete.

### 5.3 Frontend behavior

The frontend added the accessible mode selector, tracks selected mode in application state, sends it in the request, and restores it when opening conversation history. Document QA responses display mode and answer status, citation evidence IDs, source filenames, and section paths. Insufficient-evidence results receive a distinct accessible label.

The UI uses safe text rendering for citation and message metadata, sanitizes rendered Markdown where configured, preserves retry behavior, associates late responses with the correct conversation, and includes responsive and keyboard-accessibility styles.

### 5.4 Session and conversation behavior

Conversation histories remain in memory and are scoped to an anonymous session. Session A cannot retrieve Session B's conversation using its ID. Citation metadata is stored on the corresponding assistant message and returned by history retrieval. This is temporary application history, not a durable personal database.

---

## 6. HADOTA runtime, limits, and safety controls

The following are documented defaults of the host application, not measured capacity or security certification:

| Control | Default |
|---|---:|
| Maximum request body | 65,536 bytes |
| Maximum message size | 4,000 characters |
| Maximum active sessions | 25 |
| Conversations per session | 5 |
| Idle session expiry | 900 seconds |
| Absolute session lifetime | 14,400 seconds |
| Page-close grace period | 30 seconds |
| Per-session generation rate | 10 requests per 60 seconds |
| Process-wide generation rate | 20 requests per 60 seconds |
| Concurrent active model generations | 1 |

The defaults are bounded local-use guardrails, not throughput measurements or a guarantee against deliberate abuse. Session and conversation state is in memory and is cleared when the server process restarts.

Recorded API endpoints include:

- `GET /api/health` — web-process liveness.
- `GET /api/ready` — local runtime/model readiness.
- `POST /api/session` — create or resolve the anonymous session.
- `POST /api/session/close` — best-effort page-close signal.
- `DELETE /api/session` — end the current session.
- `POST /api/conversations` — create a conversation.
- `GET /api/conversations` — list conversations owned by the session.
- `GET /api/conversations/{conversation_id}` — read an owned conversation.
- `DELETE /api/conversations/{conversation_id}` — delete an owned conversation.
- `POST /api/conversations/{conversation_id}/continue` — continue an eligible incomplete answer.
- `POST /api/conversations/{conversation_id}/messages` — send a message and wait for its completed response.

The current source code and schemas are authoritative if a route or default changes.

---

## 7. Dataset and retrieval evaluation

### 7.1 Frozen dataset

The frozen evaluation dataset is `data/evaluation/ground_truth_v1.json`.

| Property | Recorded value |
|---|---|
| Name | `local_mini_rag_ground_truth` |
| Version | `1.0.0` |
| SHA-256 | `aa5893ace879e4790487397c4de6799b90d381c779a09b332fadfc8315051c2b` |
| Cases | 25 |
| Direct-answerable | 12 |
| Multi-chunk | 6 |
| Unanswerable | 4 |
| Weak-match | 3 |
| Language variants | English 25, Arabic 5, mixed 5 |

### 7.2 Saved retrieval run

The saved run `reports/section_6/retrieval_run.jsonl` contained 35 records, all with status `ok`. The evaluator scored 24 answerable query variants using the saved retrieval records. No new retrieval calls or indexing were performed by this evaluation.

### 7.3 Overall retrieval metrics

| K | Hit rate | Precision | Recall | MRR | nDCG |
|---:|---:|---:|---:|---:|---:|
| 1 | 54.17% | 54.17% | 43.06% | 54.17% | 54.17% |
| 3 | 91.67% | 37.50% | 81.25% | 72.22% | 71.27% |
| 5 | 91.67% | 24.17% | 85.42% | 72.22% | 73.24% |
| 10 | 100.00% | 14.17% | 97.92% | 73.23% | 77.65% |

For this run, larger K improved hit rate and recall while precision fell as more ranks were included. These metrics describe this dataset and search configuration; they are not universal quality guarantees.

Category observations at K=5:

- Direct-answerable: hit rate 93.75%, recall 93.75%, MRR 73.96%, nDCG 78.55%.
- Multi-chunk: hit rate 87.50%, recall 68.75%, MRR 68.75%, nDCG 62.64%.

Small language subgroup sample sizes make language comparisons exploratory.

### 7.4 Retrieval report files

Present at the recorded inventory check:

- `reports/section_6/baseline_snapshot.json`
- `reports/section_6/retrieval_run.jsonl`
- `reports/section_6/retrieval_evaluation.json`
- `reports/section_6/retrieval_case_results.jsonl`

---

## 8. Grounded generation, citation, and abstention assessments

### 8.1 D01: RuntimeInterface operations

The question was: “Which operations does RuntimeInterface define?” The source chunk listed `health()`, `list_models()`, `generate(request)`, and `generate_stream(request)`.

Recorded case-level results:

- Answer-correctness rubric: 10/10.
- Reference facts present: 4/4.
- Claim-level groundedness: 4/4.
- Citation support and coverage: 4/4.
- Citation path validation: PASS.

The answer cited `README_03_Local_Runtime_Engineering.md`, section path `Local LLM Runtime Engineering > Project Components > Runtime Interface`.

### 8.2 M05: multi-chunk session resource policy

The question asked for session limits, lifetimes, rate limits, and concurrent-generation limit. Seven assessed facts were:

1. At most 25 active sessions.
2. At most 5 conversations per session.
3. Idle TTL of 900 seconds.
4. Absolute TTL of 14,400 seconds.
5. Per-session limit of 10 requests per 60 seconds.
6. Process-wide limit of 20 requests per 60 seconds.
7. One active generation at a time.

The final citation-source review found all 7 of 7 facts supported by cited sources. Two gold chunks were retrieved. The case was reviewed in English, Arabic, and mixed-language variants; the final comparison showed three answered variants. An earlier Arabic attempt abstained before a successful Arabic rerun, so language adherence was not perfectly consistent across attempts.

An optional structured judge review for M05 returned `pass`, with factual support, completeness, and citation support scores each 2/2 and no missing facts or unsupported claims. This is a selected LLM-as-a-Judge review, not a corpus-wide judge metric.

### 8.3 Abstention sample

The two-case confusion matrix contained one answerable case D01 and one unanswerable case U01:

| Positive class: abstention | Result |
|---|---:|
| TP | 1 |
| FP | 0 |
| FN | 0 |
| TN | 1 |
| Precision | 100.00% |
| Recall | 100.00% |
| F1 | 100.00% |
| Cases | 2 |

These perfect values are based on two cases only and should not be generalized.

### 8.4 No aggregate generation evaluation

Generation evaluator modules and tests were created, and selected answer cases were reviewed. However, no saved generation JSONL covering the full evaluation set was supplied to the evaluator. Therefore, aggregate generation metrics and generation case-result reports were not produced. Case-level reviews must not be presented as full-dataset generation performance.

---

## 9. Performance and reproducibility observations

### 9.1 Latency measurements

Measurements were recorded on one local Windows setup. Warm-up was excluded.

| Measurement | Measured runs | Mean | Median | Observed range |
|---|---:|---:|---:|---:|
| Retrieval latency | 10 | 23.368 ms | 13.561 ms | 7.326–69.940 ms |
| Context and prompt preparation | 10 | 5.667 ms | 5.376 ms | 3.761–7.675 ms |
| Generation wall clock | 3 | 6,593.915 ms | 6,534.818 ms | 6,532.180–6,714.748 ms |
| End-to-end wall clock | 3 | 6,647.313 ms | 6,648.863 ms | 6,631.039–6,662.038 ms |

Context/prompt preparation reused saved retrieval results. Generation-only measurement did not invoke retrieval. End-to-end measurement included retrieval and generation. These are observations, not controlled benchmarks.

### 9.2 Recorded machine and runtime

Recorded at different local snapshot times in December 2026:

- Windows 11 Home / Windows 11 build family.
- Intel Core Ultra 7 255H, 16 logical processors.
- 31.4 GB reported system memory.
- NVIDIA GeForce RTX 5070 Laptop GPU; an earlier `nvidia-smi` snapshot reported 8,151 MiB total and 6,144 MiB free.
- Ollama 0.40.21.
- Model `qwen3.8:27b`, reported by Ollama as 17 GB, with a recorded CPU/GPU split.
- Python 3.13.0; recorded package versions included sentence-transformers 6.3.0, torch 2.12.0+cu130, ChromaDB 1.5.9, Pydantic 2.13.4, and NumPy 2.4.5.

These environment readings are snapshots and can change. They are not minimum system requirements.

### 9.3 Dataset and source reproducibility

- Frozen dataset version: 1.0.0.
- Dataset SHA-256: `aa5893ace879e4790487397c4de6799b90d381c779a09b332fadfc8315051c2b`.
- Git revision observed during local inspection: `7401dca`.
- The local Git working tree showed 85 changed-path entries at that inspection. This was a local status snapshot and does not determine GitHub's state.
- Project files were reported as uploaded to GitHub.

---

## 10. HADOTA integration validation

### 10.1 Backend and tests

Recorded integration checks included request schema validation, General Chat path preservation, Document QA dispatch, normalized assistant turn mapping, citation persistence, error mapping, rollback, service-level integration, API routes, session/concurrency regression, and conversation reload.

Recorded test results:

| Test scope | Result |
|---|---:|
| Message-mode schema tests | 25 passed initially; later focused schema suite included in broader runs |
| Document QA dispatch tests | 28 passed |
| Citation persistence focused tests | 56 passed |
| Error/failure semantics focused endpoint tests | 40 passed after correction |
| Service-level integration tests | 8 passed |
| API route tests | 40 passed |
| Session and concurrency regression tests | 71 passed |
| Conversation reload focused tests | 67 passed |
| Full Python suite at final regression stage | 909 passed, 28 ChromaDB deprecation warnings |

Counts above belong to individual recorded test commands and overlap; do not add them to calculate a total.

### 10.2 Frontend checks

Frontend checks verified mode selection and state restoration, request mode preservation on retry, answer status and citation rendering, insufficient-evidence labels, busy/error/retry behavior, conversation association, safe text rendering and Markdown sanitization, responsive layout, accessibility labels, keyboard focus, and reduced-motion styles.

Recorded frontend verification passed 40 automated tests. `node --check frontend/app.js` passed. The frontend tests and source audits do not establish support for browser streaming; the browser chat remains non-streaming.

### 10.3 Local Ollama smoke scenarios

The corrected local smoke run created a session cookie and exercised:

- General Chat: HTTP 200, assistant answer “Hello!”, generation completed.
- Answerable Document QA: HTTP 200, `answered`, RuntimeInterface operations answer, one citation (E1), generation completed.
- Unanswerable Document QA: HTTP 200, `insufficient_evidence`, no citations, generation completed.

Indexing was not invoked. These are selected real local model interactions, not a broad quality benchmark.

### 10.4 Additional integration scenarios

Recorded scenarios also covered a multi-chunk answer, an unanswerable query about chlorophyll/photosynthesis, a weak-match retry-policy query, Arabic and mixed-language requests, citation persistence after conversation reload, session isolation, a concurrent busy response, and runtime-failure mapping.

- M05 multi-chunk case returned an answer and two citations in one recorded English run; both gold chunks were retrieved.
- U01 returned `insufficient_evidence` and zero citations.
- W01 abstained when evidence did not specify retry count or backoff policy.
- Arabic D01 eventually returned Arabic text and all four expected operation markers.
- Mixed-language D01 returned all four operation names.
- Conversation reload preserved answer and citation metadata.
- Cross-session conversation access returned 404.
- Concurrent request returned 429 with a retryable busy message while another request was active.

The Arabic generation behavior varied on an earlier attempt; the later successful rerun should be reported alongside that limitation.

---

## 11. Test and quality status

Recorded checks included:

- Evaluation package tests: 15 passed.
- Focused HADOTA integration tests: 165 passed.
- Existing RAG test directories: 424 passed, 28 ChromaDB deprecation warnings.
- Existing HADOTA test selection: 169 passed.
- Full Python suite: 909 passed, 28 ChromaDB deprecation warnings.
- Python compilation: passed.
- JavaScript syntax: passed for `frontend/app.js`.
- Dependency consistency: `pip check` reported no broken requirements.
- Knowledge-base check: 228 collection records, 228 processed chunks, stored IDs matched, no indexing invoked.

These test runs occurred at different points and some subsets overlap. The final full-suite result is 909 passed. ChromaDB warnings were deprecations from the installed package path, not test failures.

---

## 12. Report inventory

At the recorded inventory check, 4 of 11 expected files were present under `reports/section_6/`.

Present:

- `baseline_snapshot.json` (3,183 bytes at inspection).
- `retrieval_run.jsonl` (389,188 bytes at inspection).
- `retrieval_evaluation.json` (5,846 bytes at inspection).
- `retrieval_case_results.jsonl` (11,955 bytes at inspection).

Missing at inventory time:

- `generation_evaluation.json`.
- `generation_case_results.jsonl`.
- `citation_review.jsonl`.
- `abstention_confusion_matrix.json`.
- `performance_observations.json`.
- `integration_test_report.json`.
- `final_rag_evaluation_report.json`.

The notebook contains selected saved evidence for some of these areas, but missing files were not fabricated. The inventory result means the expected standalone artifact files were absent at inspection time; it does not mean the corresponding case-level discussion or test results never occurred.

---

## 13. Limitations and interpretation guide

1. The frozen dataset contains 25 cases. Retrieval metrics score 24 answerable variants, while category/language slices are smaller.
2. Aggregate generation JSONL was unavailable, so no complete-dataset generation report was produced.
3. Groundedness and citation results are selected case-level reviews, not corpus-wide estimates.
4. Abstention metrics use only two cases; 100% scores are not predictive guarantees.
5. The optional LLM judge assessed a selected M05 response; it is not a human audit or aggregate judge score.
6. Performance was measured on one local Windows machine and model configuration with a small number of repetitions.
7. Model behavior, response time, runtime placement, and available memory depend on local hardware and Ollama configuration.
8. The high-level Ollama route did not expose raw model logits in the recorded experiments. Synthetic logits were educational only.
9. Structured-output/schema compliance does not prove answer truth.
10. The knowledge base is limited to its indexed documents. Citations do not guarantee that source documents themselves are correct or up to date.
11. HADOTA session and conversation state is temporary and in-memory; it is not durable storage.
12. No independent security certification or public-production readiness is claimed.

---

## 14. Reproduction commands

Run from the project root in PowerShell. These commands use existing project data and local dependencies.

Check the interpreter and package consistency:

```powershell
python --version
python -m pip check
```

Run focused evaluation tests and process the saved retrieval run:

```powershell
python -m pytest tests\evaluation -q
python -m app.evaluation.run
```

Run the full automated suite:

```powershell
python -m pytest tests -q
```

For local API smoke testing, start Ollama and ensure the configured model is available, then launch the web application:

```powershell
python -m uvicorn app.web.main:app --host 127.0.0.1 --port 8000
```

Check liveness and readiness from another PowerShell window:

```powershell
Invoke-RestMethod 'http://127.0.0.1:8000/api/health'
Invoke-RestMethod 'http://127.0.0.1:8000/api/ready'
```

The saved retrieval evaluation does not rerun retrieval, generation, or indexing. Local Ollama smoke tests do invoke the model and require the runtime to be available.

---

## 15. Project files and reading order

- `notebooks/06_rag_evaluation_and_hadota_integration.ipynb` — experiment narrative and saved outputs.
- `data/evaluation/ground_truth_v1.json` — frozen evaluation dataset.
- `app/evaluation/` — dataset models/loader, metric implementations, evaluators, report models, and runner.
- `tests/evaluation/` — evaluation package tests.
- `reports/section_6/` — frozen retrieval run and available retrieval outputs.
- `app/rag/` — grounded-answer contracts, prompt building, generation, and service orchestration.
- `app/retrieval/` — semantic retrieval service.
- `app/embeddings/` — embedding model and encoding components.
- `app/vector_store/` — Chroma storage and indexing components.
- `frontend/` — HADOTA browser UI, including the integrated Document QA mode.

## References

- [Introduction to Information Retrieval: Evaluation](https://nlp.stanford.edu/IR-book/html/htmledition/evaluation-in-information-retrieval-1.html)
- [scikit-learn: nDCG score](https://scikit-learn.org/stable/modules/generated/sklearn.metrics.ndcg_score.html)
- [RAGAS: Faithfulness](https://docs.ragas.io/en/stable/concepts/metrics/available_metrics/faithfulness/)
- [FastAPI: Request Body](https://fastapi.tiangolo.com/tutorial/body/)
- [FastAPI: Testing](https://fastapi.tiangolo.com/tutorial/testing/)
- [Pydantic: Models](https://docs.pydantic.dev/latest/concepts/models/)
- [pytest documentation](https://docs.pytest.org/en/stable/)
- [W3C Web Content Accessibility Guidelines (WCAG) 2.2](https://www.w3.org/TR/WCAG22/)
- [DOMPurify](https://github.com/cure53/DOMPurify)

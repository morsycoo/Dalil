# Dalil Notebooks

The notebooks document the development of **Dalil — Local Knowledge Assistant**, from loading source documents to evaluating grounded answers and integrating Document QA into the local chat application. They are designed to be read in numerical order: each stage builds on data, components, or findings from earlier stages.

## Notebook roadmap

| # | Notebook | Main stage |
|---:|---|---|
| 1 | [`01_document_loading_and_text_extraction.ipynb`](01_document_loading_and_text_extraction.ipynb) | Discover source files, extract text, validate records, and persist the raw processed corpus. |
| 2 | [`02_text_chunking.ipynb`](02_text_chunking.ipynb) | Audit document structure and create traceable, size-controlled chunks. |
| 3 | [`03_embeddings_and_vector_database.ipynb`](03_embeddings_and_vector_database.ipynb) | Prepare and validate multilingual embeddings, then index them in persistent ChromaDB. |
| 4 | [`04_semantic_retrieval.ipynb`](04_semantic_retrieval.ipynb) | Search the vector collection and inspect ranked passages and retrieval behavior. |
| 5 | [`05_grounded_answer_generation.ipynb`](05_grounded_answer_generation.ipynb) | Turn retrieved passages into evidence-grounded answers with citations and abstention behavior. |
| 6 | [`06_rag_evaluation_and_hadota_integration.ipynb`](06_rag_evaluation_and_hadota_integration.ipynb) | Evaluate retrieval and selected answers, record local observations, and integrate Document QA into HADOTA. |

## 01 — Document loading and text extraction

This notebook develops the ingestion foundation. It explores text extraction from Markdown, plain-text, and PDF files; discovers and filters candidate documents; defines validated document and page records; and examines serialization and JSONL persistence. Later sections audit the real source corpus, check extraction integrity, and implement deterministic IDs, hashes, duplicate and update detection, and failure recovery.

**Output:** validated document and page records that preserve source identity and page provenance for downstream processing. PDF extraction uses native text and does not perform OCR.

## 02 — Text chunking

This notebook takes the processed records and studies how to split them into passages that fit the embedding and retrieval workflow. It audits the input corpus and document structure, defines a chunk record with source metadata, explores chunk size and overlap, and checks that boundaries preserve useful context. It also validates chunk IDs, content, source-document references, and chunking configuration before saving the processed chunks.

**Output:** chunk records that retain links to their document, page, section, and source positions so retrieved text can be cited and traced.

## 03 — Embeddings and vector database

This notebook prepares the embedding and persistent-index stages. It audits the local Python and ML environment, validates the selected `intfloat/multilingual-e5-base` configuration and pinned revision, and checks model/tokenizer availability. It loads and audits the chunk corpus, generates normalized 768-dimensional vectors with the appropriate E5 passage prefix, saves an embedding artifact and manifest, and indexes the aligned chunks and vectors in ChromaDB using cosine distance.

The recorded baseline indexed 228 chunks across six source documents. The notebook checks artifact hashes, vector shape and dtype, normalization, ID alignment, collection metadata, persistence after reopening, and re-indexing behavior. These counts describe the recorded indexing run; later local database state may differ.

**Output:** processed embedding artifacts and a persistent ChromaDB collection ready for semantic retrieval.

## 04 — Semantic retrieval

This notebook builds on the existing embeddings and vector database. It verifies the baseline and existing component contracts, prepares queries with the E5 query prefix, encodes them using the matching model configuration, and searches the cosine-distance collection. It inspects ranked chunks, distances, metadata, and source provenance, then explores retrieval behavior and failure cases without rebuilding the corpus.

**Output:** ranked evidence passages that downstream answer generation can use, with metadata retained for source attribution.

## 05 — Grounded answer generation

This notebook develops the answer stage on top of retrieval. The workflow assembles retrieved passages into a bounded evidence context, builds a prompt that directs the local model to answer from that evidence, and normalizes the generation result. It examines answer status, evidence references, citation mapping, validation, and what happens when the retrieved material is not sufficient to support an answer.

**Output:** an answer result that distinguishes supported answers from `insufficient_evidence` and associates supported claims with retrieved sources. A citation makes the source traceable; it does not guarantee that the source itself is correct or up to date.

## 06 — RAG evaluation and HADOTA integration

This notebook evaluates the retrieval and answer workflow and records its integration into HADOTA as a separate Document QA mode alongside General Chat. It uses a frozen multilingual question set, saved retrieval runs, retrieval metrics, selected reviews of answer correctness and citation support, abstention observations, and local latency measurements. It also records integration checks for API behavior, conversation history, citation retention, frontend display, and failure handling.

The documented evaluation includes a 25-case dataset and saved retrieval measurements. Answer quality, citation support, and abstention were reviewed on selected cases; those small samples are not corpus-wide guarantees. Performance measurements describe the tested local Windows machine and model configuration, not a universal benchmark.

**Output:** evaluation evidence and an integrated local Document QA experience. The saved retrieval evaluation uses recorded retrieval results and does not itself rerun indexing or generation.

## How to use the notebooks

1. Read and run the notebooks in order when reproducing the complete pipeline.
2. Start with the repository root as the working directory, unless a notebook cell explicitly resolves paths relative to `notebooks/`.
3. Review each notebook's environment and dependency notes before running model or database cells. Embedding and generation stages may require locally available model files, sufficient memory, and the configured local services.
4. Treat recorded outputs as evidence from their stated run. Re-running a cell can produce different timing or model output, and may update local artifacts.
5. Use the associated guides in [`docs/`](../docs/) for the implemented components and the project README for application setup.

## Pipeline at a glance

```text
01 Load and extract
        ↓
02 Chunk and preserve provenance
        ↓
03 Embed and index
        ↓
04 Retrieve ranked evidence
        ↓
05 Generate a grounded answer or abstain
        ↓
06 Evaluate and integrate with HADOTA
```

## Scope notes

- General Chat and Document QA are separate modes; the RAG notebooks describe the document-grounded path.
- The initial indexed corpus is small, so recorded retrieval scores should not be generalized to arbitrary collections.
- Scanned PDF OCR, broad production benchmarking, and claims of guaranteed factual correctness are outside what these notebooks establish.

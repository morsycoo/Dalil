# Dalil Knowledge Base

This guide explains how Dalil turns local documents into searchable evidence and uses that evidence to answer questions. It brings together the document-loading, chunking, embedding, vector-storage, retrieval, and grounded-answer stages.

Dalil is a local knowledge assistant. In Document QA mode, it searches the configured corpus, generates an answer from retrieved passages, and displays source references when the available evidence supports an answer. If the evidence is insufficient, it can say so instead of presenting an unsupported response.

## Knowledge-base flow

```text
Local source files
        ↓
Discovery and text extraction
        ↓
Validated document and page records
        ↓
Text chunks with source metadata
        ↓
Multilingual E5 embeddings
        ↓
Persistent ChromaDB collection
        ↓
Question retrieval → evidence-grounded answer and citations
```

The ingestion, chunking, embedding, and indexing stages prepare the corpus. Retrieval and answer generation happen when a user asks a question. Rebuilding the index is not required for every question.

## Supported source documents

The documented ingestion pipeline discovers supported files recursively and extracts text from:

| Format | Extraction behavior |
|---|---|
| `.txt` | UTF-8 text, including files with a UTF-8 BOM. |
| `.md` | UTF-8 Markdown; headings, lists, tables, and code fences remain in the extracted text. |
| `.pdf` | Native, selectable text extracted page by page with PyMuPDF. This is not OCR. |

The recorded default maximum file size is 25 MiB. Hidden files, symbolic links, unsupported formats, empty files, and files that fail the safety checks are skipped. See [Document Loading and Text Extraction](README_01_Document_Loading_and_Text_Extraction.md) for discovery, extraction, validation, and persistence details.

## Processing and provenance

Each source is represented by validated document and page records. Document IDs are deterministic for a source's relative path. SHA-256 hashes distinguish the original file bytes from the normalized extracted text. PDF page numbers are one-based; text and Markdown files use one logical page.

Processed records are stored as JSON Lines under `data/knowledge_base/processed/`. The later chunking stage splits extracted text into bounded passages while retaining document, page, section, and character-position information. That provenance is carried into the index so retrieved passages can be traced back to their source.

The ingestion and chunking stages are described in [README_01](README_01_Document_Loading_and_Text_Extraction.md) and [README_02](README_02_text_chunking.md).

## Embeddings and vector database

The recorded embedding configuration uses `intfloat/multilingual-e5-base`, pinned to a model revision, with 768-dimensional normalized vectors. Passage and query text use the E5 prefixes `passage: ` and `query: ` respectively. Using the same model revision and the correct prefix at query time is necessary for compatibility with the indexed vectors.

The persistent vector database is ChromaDB, configured for cosine distance. The historical collection name is `hadota_chunks_e5_base_v1`; it retains the earlier host-application name and does not change the product name Dalil.

The original Day 3 indexing record reports 228 chunks, 228 embeddings, and 228 indexed records across six source documents. Those are recorded baseline figures, not a promise about every later local database state. The local development database was subsequently updated with a Dalil identity record; its reported count became 229. That extra database-only record was not part of the original processed chunks and embedding artifacts, so the 228-record baseline artifacts and the later 229-record local database are distinct snapshots.

See [README_03](README_03_embeddings_and_vector_database.md) for the embedding configuration, ChromaDB setup, integrity checks, and recorded indexing results.

## Retrieval and answering

For a Document QA question, Dalil encodes the query, searches the persistent collection, and selects relevant passages. The answer service supplies those passages to the local language model as evidence, then validates answer status and citation relationships before returning the response.

When an answer is supported, the interface can show source file names, section paths, and evidence labels such as `E1`. A citation identifies the retrieved source used for an answer; it does not independently verify that the source document is correct or current. If the retrieved evidence is not enough, Dalil may return an `insufficient_evidence` response without citations.

Retrieval implementation and experiment details are covered by [README_04_semantic_retrieval.md](../../../../outputs/README_04_semantic_retrieval.md) and [README_06_RAG_Evaluation.md](../../../../README_06_RAG_Evaluation.md). General Chat is a separate mode and is not restricted to the indexed knowledge base.

## Rebuild and inspect the index

Run commands from the project root in PowerShell. Check the exact options supported by the current checkout before processing files:

```powershell
python -m app.ingestion.cli --help
```

The recorded Day 3 indexer validates the processed chunks, embedding archive, manifest, chunk-to-vector alignment, metadata, and collection integrity before and during writes. Review its implementation and report before rebuilding the index. Do not delete or recreate the persistent ChromaDB directory as a troubleshooting shortcut; it contains the local index.

For semantic retrieval and evaluation commands, see the [retrieval guide](../../../../outputs/README_04_semantic_retrieval.md) and [RAG evaluation guide](../../../../README_06_RAG_Evaluation.md). These guides describe recorded project snapshots; use the current code and generated reports as the authority when their details differ.

## Scope and limitations

- The recorded original corpus is small: six documents and 228 chunks.
- PDF extraction reads native text and does not perform OCR on scanned pages.
- Retrieval relevance depends on the corpus, question, embedding model, and search configuration.
- Grounded answers and citations make source tracing possible but do not guarantee source truth.
- Abstention, evaluation, and latency observations come from the specific recorded cases and local machine; they are not general performance guarantees.
- The historical ChromaDB collection name and later local-only record should not be confused with the original reproducible corpus artifacts.

## Related documentation

- [Document Loading and Text Extraction](README_01_Document_Loading_and_Text_Extraction.md)
- [Text Chunking](README_02_text_chunking.md)
- [Embeddings and Vector Database](README_03_embeddings_and_vector_database.md)
- [Semantic Retrieval](../../../../outputs/README_04_semantic_retrieval.md)
- [RAG Evaluation and HADOTA Integration](../../../../README_06_RAG_Evaluation.md)
- [Dalil knowledge profile](../../../../Dalil_Knowledge_Base.md)

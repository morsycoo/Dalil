# RAG Evaluation and HADOTA Integration

This guide accompanies [`notebooks/06_rag_evaluation_and_hadota_integration.ipynb`](../notebooks/06_rag_evaluation_and_hadota_integration.ipynb). It documents the frozen evaluation data, saved retrieval measurements, selected grounded-answer reviews, local performance observations, and HADOTA integration checks.

The project is **Dalil — Local Knowledge Assistant**. HADOTA is the existing local chat application into which Dalil's Document QA mode was integrated. General Chat remains a separate mode.

## Scope

The notebook records the evaluation dataset, saved retrieval metrics, selected grounded-generation and citation reviews, abstention observations, local performance measurements, HADOTA integration checks, and reproducibility metadata. The reusable evaluation implementation, tests, datasets, and reports are maintained in project files rather than existing only in notebook cells.

## Evaluation dataset

The frozen dataset is `data/evaluation/ground_truth_v1.json`.

| Property | Recorded value |
|---|---|
| Dataset name | `local_mini_rag_ground_truth` |
| Version | `1.0.0` |
| SHA-256 | `aa5893ace879e4790487397c4de6799b90d381c779a09b332fadfc8315051c2b` |
| Cases | 25 |
| Direct-answerable | 12 |
| Multi-chunk | 6 |
| Unanswerable | 4 |
| Weak-match | 3 |
| Corpus | 228 chunks across 6 documents |

The dataset contains English, Arabic, and mixed-language variants. Arabic and mixed-language retrieval subgroups each contain only three scored variants, so subgroup results should be interpreted cautiously.

## Retrieval evaluation

The saved run `reports/section_6/retrieval_run.jsonl` contains 35 records, all with status `ok`. The evaluator scored 24 answerable query variants at K values 1, 3, 5, and 10. It reused the saved retrieval run; no new retrieval or indexing was performed.

| K | Hit rate | Precision | Recall | MRR | nDCG |
|---:|---:|---:|---:|---:|---:|
| 1 | 54.17% | 54.17% | 43.06% | 54.17% | 54.17% |
| 3 | 91.67% | 37.50% | 81.25% | 72.22% | 71.27% |
| 5 | 91.67% | 24.17% | 85.42% | 72.22% | 73.24% |
| 10 | 100.00% | 14.17% | 97.92% | 73.23% | 77.65% |

Increasing K improved hit rate and recall in this dataset. Precision decreases at larger K because more retrieved positions are included in its denominator. These scores describe this frozen dataset and run, not arbitrary documents or queries.

Saved retrieval reports:

- `reports/section_6/retrieval_evaluation.json`
- `reports/section_6/retrieval_case_results.jsonl`

## Grounded generation and citation review

Grounded-generation quality was reviewed on selected cases. These case-level assessments are not aggregate generation metrics over the full dataset.

### D01: direct answer

The question asks which operations `RuntimeInterface` defines. The reviewed answer included all four reference facts: `health()`, `list_models()`, `generate(request)`, and `generate_stream(request)`.

| Assessment | Result |
|---|---:|
| Answer-correctness rubric | 10/10 |
| Reference facts present | 4/4 |
| Claims grounded in cited evidence | 4/4 |
| Citation coverage | 4/4 |

### M05: multi-chunk answer

M05 asks about HADOTA session limits, lifetimes, generation rate limits, and concurrent generation. The final source-support review found that cited sources supported all seven assessed facts.

| Assessment | Result |
|---|---:|
| Reference facts supported by cited sources | 7/7 |
| Query-language variants reviewed | 3 |
| Optional structured judge verdict | Pass |

This is a selected case review, not an automatic citation-support score across the entire dataset.

### Abstention

The reviewed confusion matrix contained one answerable and one unanswerable case.

| Measure | Result |
|---|---:|
| True positive abstentions | 1 |
| False positive abstentions | 0 |
| False negative abstentions | 0 |
| True negatives | 1 |
| Precision | 100.00% |
| Recall | 100.00% |
| F1 | 100.00% |
| Cases | 2 |

These values describe a two-case sample and should not be generalized as expected abstention performance.

## Language and multi-chunk observations

English, Arabic, and mixed-language variants were exercised for selected cases. The final recorded M05 comparison included three answered variants. An earlier Arabic attempt returned insufficient evidence before a successful Arabic rerun, so language adherence was not perfectly consistent across attempts.

The M05 multi-chunk review retrieved both gold chunks and assessed seven facts against cited source text. This single case does not establish multi-chunk performance for the full dataset.

## Performance observations

Measurements were collected on one local Windows machine using the configured Ollama runtime and model. Warm-up calls were excluded.

| Measurement | Measured runs | Mean | Median |
|---|---:|---:|---:|
| Retrieval latency | 10 | 23.368 ms | 13.561 ms |
| Context and prompt preparation | 10 | 5.667 ms | 5.376 ms |
| Generation wall-clock latency | 3 | 6,593.915 ms | 6,534.818 ms |
| End-to-end wall-clock latency | 3 | 6,647.313 ms | 6,648.863 ms |

Context preparation reused saved retrieval results. The generation-only measurement did not invoke retrieval; the end-to-end measurement included retrieval and generation. These observations are not controlled benchmarks or performance guarantees.

The recorded environment included Windows 11, Python 3.13, an Intel Core Ultra 7 255H processor, an NVIDIA GeForce RTX 5070 Laptop GPU, and Ollama serving `qwen3.8:27b`. Resource availability and runtime placement can vary.

## HADOTA integration

Dalil is integrated as a separate Document QA mode in HADOTA. The existing General Chat path was preserved. Document QA responses include an answer status and citation metadata; insufficient evidence is represented as `insufficient_evidence`.

Recorded checks covered:

- General Chat, answerable Document QA, and unanswerable Document QA local Ollama scenarios.
- Citation metadata retention after conversation reload.
- Session isolation and conversation ownership.
- Busy responses, runtime-error mapping, and failed-turn rollback.
- Frontend mode selection, citation and abstention display, safe rendering, responsive behavior, and accessibility source checks.
- No-reindex verification: the collection remained at 228 records and stored IDs matched the processed chunk IDs.

The recorded full Python suite passed 909 tests, with 28 ChromaDB deprecation warnings. Selected local Ollama smoke scenarios passed and require the local runtime and model.

## Reproducibility

Run commands from the project root in PowerShell.

Check Python and dependency consistency:

```powershell
python --version
python -m pip check
```

Run evaluation tests and the saved retrieval evaluation:

```powershell
python -m pytest tests\evaluation -q
python -m app.evaluation.run
```

Run the full automated suite:

```powershell
python -m pytest tests -q
```

The saved retrieval evaluation consumes the frozen dataset and retrieval JSONL; it does not perform new retrieval, generation, or indexing. Local Ollama smoke scenarios require Ollama and the configured model to be available.

## Artifacts and limitations

At inventory time, 4 of 11 expected report files were present.

Present:

- `baseline_snapshot.json`
- `retrieval_run.jsonl`
- `retrieval_evaluation.json`
- `retrieval_case_results.jsonl`

Missing at inventory time:

- `generation_evaluation.json`
- `generation_case_results.jsonl`
- `citation_review.jsonl`
- `abstention_confusion_matrix.json`
- `performance_observations.json`
- `integration_test_report.json`
- `final_rag_evaluation_report.json`

Generation, citation, abstention, performance, and integration findings were recorded in the notebook or reviewed as selected cases. Missing aggregate files were not inferred or fabricated. In particular, a generation JSONL covering the complete dataset was unavailable, so aggregate generation metrics were not produced.

Other limitations include the small dataset and subgroup sizes, selected-case groundedness and citation reviews, two-case abstention metrics, and performance measurements from one local environment.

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

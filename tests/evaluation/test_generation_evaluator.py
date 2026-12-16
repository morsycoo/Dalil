from app.evaluation.dataset_loader import canonical_dataset_hash
from app.evaluation.dataset_models import DatasetSnapshot, FrozenDataset
from app.evaluation.generation_evaluator import evaluate_generation


def make_dataset():
    cases = [
        {
            "case_id": "D01",
            "category": "direct_answerable",
            "query_variants": {"en": "Question?"},
            "expected_answer": "Answer.",
            "atomic_facts": ["Fact."],
            "gold_chunk_ids": ["c1"],
            "gold_document_ids": ["d1"],
            "related_chunk_ids": [],
            "relevance_grades": {"c1": 3},
            "expected_abstention": False,
        },
        {
            "case_id": "U01",
            "category": "unanswerable",
            "query_variants": {"en": "Unknown?"},
            "expected_answer": "Insufficient evidence.",
            "atomic_facts": [],
            "gold_chunk_ids": [],
            "gold_document_ids": [],
            "related_chunk_ids": [],
            "relevance_grades": {},
            "expected_abstention": True,
        },
    ]
    data = {
        "dataset_name": "test",
        "dataset_version": "1.0.0",
        "corpus": {},
        "case_count": 2,
        "cases": cases,
    }
    return FrozenDataset(
        DatasetSnapshot.from_dict(data),
        canonical_dataset_hash(data),
    )


def test_generation_records_include_abstention_and_citation_checks():
    dataset = make_dataset()
    records = [
        {
            "case_id": "D01",
            "language": "en",
            "status": "answered",
            "answer": "Answer.",
            "evidence_ids": ["E1"],
            "citations": [{
                "evidence_id": "E1",
                "file_name": "README.md",
                "section_path": ["Guide"],
            }],
        },
        {
            "case_id": "U01",
            "language": "en",
            "status": "insufficient_evidence",
            "answer": "Insufficient evidence.",
            "evidence_ids": [],
            "citations": [],
        },
    ]
    report, rows, citations = evaluate_generation(dataset, records)
    assert report["abstention_confusion_matrix"] == {
        "tp": 1, "fp": 0, "fn": 0, "tn": 1, "cases": 2
    }
    assert report["citation_records_valid"] == 2
    assert len(rows) == len(citations) == 2
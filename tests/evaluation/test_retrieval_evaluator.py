from app.evaluation.dataset_loader import canonical_dataset_hash
from app.evaluation.dataset_models import DatasetSnapshot, FrozenDataset
from app.evaluation.retrieval_evaluator import evaluate_retrieval


def make_dataset():
    case = {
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
    }
    snapshot_data = {
        "dataset_name": "test",
        "dataset_version": "1.0.0",
        "corpus": {},
        "case_count": 1,
        "cases": [case],
    }
    snapshot = DatasetSnapshot.from_dict(snapshot_data)
    return FrozenDataset(snapshot, canonical_dataset_hash(snapshot_data))


def test_evaluates_saved_answerable_retrieval_record():
    dataset = make_dataset()
    record = {
        "case_id": "D01",
        "language": "en",
        "status": "ok",
        "dataset_version": "1.0.0",
        "dataset_sha256": dataset.sha256,
        "retrieved": [{"chunk_id": "c1"}],
    }
    report, rows = evaluate_retrieval(dataset, [record])
    assert report["answerable_variants_scored"] == 1
    assert report["groups"]["overall: all"]["at_k"]["1"]["hit_rate"] == 1.0
    assert rows[0]["retrieved_count"] == 1
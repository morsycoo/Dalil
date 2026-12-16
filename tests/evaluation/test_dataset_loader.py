import json

import pytest

from app.evaluation.dataset_loader import canonical_dataset_hash, load_dataset


def payload():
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
    snapshot = {
        "dataset_name": "test",
        "dataset_version": "1.0.0",
        "corpus": {"chunk_count": 1, "document_count": 1, "collection": "test"},
        "case_count": 1,
        "cases": [case],
    }
    return {"snapshot": snapshot, "dataset_sha256": canonical_dataset_hash(snapshot)}


def test_loads_frozen_dataset_and_checks_hash(tmp_path):
    path = tmp_path / "dataset.json"
    path.write_text(json.dumps(payload()), encoding="utf-8")
    dataset = load_dataset(path)
    assert dataset.snapshot.case_count == 1
    assert len(dataset.sha256) == 64


def test_rejects_modified_dataset_hash(tmp_path):
    value = payload()
    value["snapshot"]["dataset_version"] = "changed"
    path = tmp_path / "dataset.json"
    path.write_text(json.dumps(value), encoding="utf-8")
    with pytest.raises(ValueError, match="hash mismatch"):
        load_dataset(path)
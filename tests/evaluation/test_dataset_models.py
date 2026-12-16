import pytest

from app.evaluation.dataset_models import EvaluationCase


def direct_case():
    return {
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


def test_valid_direct_case_loads():
    case = EvaluationCase.from_dict(direct_case())
    assert case.case_id == "D01"
    assert case.gold_chunk_ids == ["c1"]


def test_category_abstention_mismatch_is_rejected():
    value = direct_case()
    value["expected_abstention"] = True
    with pytest.raises(ValueError, match="expected_abstention"):
        EvaluationCase.from_dict(value)


def test_missing_required_field_is_rejected():
    value = direct_case()
    del value["atomic_facts"]
    with pytest.raises(ValueError, match="Missing case fields"):
        EvaluationCase.from_dict(value)
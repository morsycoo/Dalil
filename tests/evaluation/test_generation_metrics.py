import pytest

from app.evaluation.generation_metrics import fact_coverage, manual_fact_summary


def test_fact_coverage_and_manual_summary():
    assert fact_coverage(3, 4) == 0.75
    result = manual_fact_summary([
        {"in_answer": True, "supported_by_cited_source": True},
        {"in_answer": True, "supported_by_cited_source": False},
    ])
    assert result["present_in_answer"] == 2
    assert result["supported_by_cited_source"] == 1


def test_invalid_fact_counts_are_rejected():
    with pytest.raises(ValueError):
        fact_coverage(3, 2)
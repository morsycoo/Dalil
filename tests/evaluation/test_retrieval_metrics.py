import pytest

from app.evaluation.retrieval_metrics import (
    hit_rate_at_k,
    ndcg_at_k,
    precision_at_k,
    recall_at_k,
    reciprocal_rank_at_k,
)


def test_top_k_metrics():
    ids = ["a", "b", "c"]
    gold = {"b", "c"}
    grades = {"a": 1, "b": 3, "c": 2}
    assert hit_rate_at_k(ids, gold, 1) == 0.0
    assert precision_at_k(ids, gold, 2) == 0.5
    assert recall_at_k(ids, gold, 2) == 0.5
    assert reciprocal_rank_at_k(ids, gold, 2) == 0.5
    assert 0 < ndcg_at_k(ids, grades, 3) <= 1


def test_invalid_k_is_rejected():
    with pytest.raises(ValueError, match="positive integer"):
        hit_rate_at_k(["a"], {"a"}, 0)
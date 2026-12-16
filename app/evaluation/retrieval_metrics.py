"""Ranking metrics used by the retrieval evaluator."""

import math
from collections.abc import Mapping, Sequence


def hit_rate_at_k(retrieved_ids: Sequence[str], gold_ids: set[str], k: int) -> float:
    _validate_k(k)
    return float(bool(set(retrieved_ids[:k]) & gold_ids))


def precision_at_k(retrieved_ids: Sequence[str], gold_ids: set[str], k: int) -> float:
    _validate_k(k)
    return len(set(retrieved_ids[:k]) & gold_ids) / k


def recall_at_k(retrieved_ids: Sequence[str], gold_ids: set[str], k: int) -> float:
    _validate_k(k)
    if not gold_ids:
        return 0.0
    return len(set(retrieved_ids[:k]) & gold_ids) / len(gold_ids)


def reciprocal_rank_at_k(retrieved_ids: Sequence[str], gold_ids: set[str], k: int) -> float:
    _validate_k(k)
    for rank, chunk_id in enumerate(retrieved_ids[:k], 1):
        if chunk_id in gold_ids:
            return 1.0 / rank
    return 0.0


def dcg_at_k(scores: Sequence[float], k: int) -> float:
    _validate_k(k)
    return sum((2**score - 1) / math.log2(rank + 1)
               for rank, score in enumerate(scores[:k], 1))


def ndcg_at_k(
    retrieved_ids: Sequence[str],
    relevance_grades: Mapping[str, int],
    k: int,
) -> float:
    _validate_k(k)
    actual = [relevance_grades.get(cid, 0) for cid in retrieved_ids[:k]]
    ideal = sorted(relevance_grades.values(), reverse=True)[:k]
    ideal_dcg = dcg_at_k(ideal, k)
    return dcg_at_k(actual, k) / ideal_dcg if ideal_dcg else 0.0


def metrics_at_k(
    retrieved_ids: Sequence[str],
    gold_ids: set[str],
    grades: Mapping[str, int],
    k: int,
) -> dict[str, float]:
    return {
        "hit_rate": hit_rate_at_k(retrieved_ids, gold_ids, k),
        "precision": precision_at_k(retrieved_ids, gold_ids, k),
        "recall": recall_at_k(retrieved_ids, gold_ids, k),
        "mrr": reciprocal_rank_at_k(retrieved_ids, gold_ids, k),
        "ndcg": ndcg_at_k(retrieved_ids, grades, k),
    }


def _validate_k(k: int) -> None:
    if type(k) is not int or k <= 0:
        raise ValueError("k must be a positive integer.")
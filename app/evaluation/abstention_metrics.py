"""Confusion-matrix and abstention metrics."""

from collections.abc import Iterable


def abstention_confusion_matrix(
    expected_abstention: Iterable[bool],
    predicted_abstention: Iterable[bool],
) -> dict[str, int]:
    expected = list(expected_abstention)
    predicted = list(predicted_abstention)
    if len(expected) != len(predicted):
        raise ValueError("Expected and predicted labels must have equal length.")
    if any(type(value) is not bool for value in expected + predicted):
        raise ValueError("Abstention labels must be booleans.")

    tp = sum(e and p for e, p in zip(expected, predicted))
    fp = sum((not e) and p for e, p in zip(expected, predicted))
    fn = sum(e and (not p) for e, p in zip(expected, predicted))
    tn = sum((not e) and (not p) for e, p in zip(expected, predicted))
    return {"tp": tp, "fp": fp, "fn": fn, "tn": tn, "cases": len(expected)}


def abstention_scores(matrix: dict[str, int]) -> dict[str, float]:
    tp, fp, fn = matrix["tp"], matrix["fp"], matrix["fn"]
    precision = tp / (tp + fp) if tp + fp else 0.0
    recall = tp / (tp + fn) if tp + fn else 0.0
    f1 = 2 * precision * recall / (precision + recall) if precision + recall else 0.0
    return {"precision": precision, "recall": recall, "f1": f1}
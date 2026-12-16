from app.evaluation.abstention_metrics import (
    abstention_confusion_matrix,
    abstention_scores,
)


def test_abstention_confusion_matrix_and_scores():
    matrix = abstention_confusion_matrix(
        [True, False, True, False],
        [True, True, False, False],
    )
    assert matrix == {"tp": 1, "fp": 1, "fn": 1, "tn": 1, "cases": 4}
    scores = abstention_scores(matrix)
    assert scores == {"precision": 0.5, "recall": 0.5, "f1": 0.5}
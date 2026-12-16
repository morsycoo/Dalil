"""Evaluate saved generation records and explicit human-review annotations."""

from collections import Counter
from collections.abc import Mapping, Sequence
from typing import Any

from app.evaluation.abstention_metrics import (
    abstention_confusion_matrix,
    abstention_scores,
)
from app.evaluation.citation_metrics import (
    claim_citation_coverage,
    validate_citations,
)
from app.evaluation.dataset_models import FrozenDataset
from app.evaluation.generation_metrics import manual_fact_summary, mean_rubric_score


def evaluate_generation(
    dataset: FrozenDataset,
    records: Sequence[Mapping[str, Any]],
) -> tuple[dict[str, Any], list[dict[str, Any]], list[dict[str, Any]]]:
    cases = {case.case_id: case for case in dataset.snapshot.cases}
    statuses = Counter()
    expected_labels = []
    predicted_labels = []
    scored_rows = []
    citation_rows = []
    reviews = []

    for record in records:
        case_id = record.get("case_id")
        if case_id not in cases:
            raise ValueError(f"Generation record references unknown case {case_id!r}.")
        case = cases[case_id]
        status = str(record.get("status", "missing"))
        statuses[status] += 1
        citations = record.get("citations") or []
        evidence_ids = record.get("evidence_ids") or []
        citation_check = validate_citations(evidence_ids, citations)

        row = {
            "case_id": case_id,
            "language": record.get("language"),
            "status": status,
            "expected_abstention": case.expected_abstention,
            "predicted_abstention": status == "insufficient_evidence",
            "citation_validation": citation_check,
        }
        if status != "error":
            expected_labels.append(case.expected_abstention)
            predicted_labels.append(status == "insufficient_evidence")

        manual_review = record.get("manual_review") or {}
        facts = manual_review.get("facts", [])
        claims = manual_review.get("claims", [])
        row["manual_fact_review"] = manual_fact_summary(facts) if facts else None
        row["claim_citation_coverage"] = (
            claim_citation_coverage(claims) if claims else None
        )
        row["answer"] = record.get("answer")
        scored_rows.append(row)

        citation_rows.append({
            "case_id": case_id,
            "language": record.get("language"),
            **citation_check,
            "claim_citation_coverage": row["claim_citation_coverage"],
        })
        if manual_review.get("rubric"):
            reviews.extend(manual_review["rubric"])

    matrix = abstention_confusion_matrix(expected_labels, predicted_labels)
    report = {
        "dataset_version": dataset.snapshot.dataset_version,
        "dataset_sha256": dataset.sha256,
        "generation_records": len(records),
        "status_counts": dict(sorted(statuses.items())),
        "abstention_confusion_matrix": matrix,
        "abstention_scores": abstention_scores(matrix),
        "mean_manual_rubric_score": mean_rubric_score(reviews),
        "citation_records_valid": sum(
            row["valid"] for row in citation_rows
        ),
        "citation_records_total": len(citation_rows),
        "generation_invoked": False,
        "retrieval_invoked": False,
        "indexing_invoked": False,
    }
    return report, scored_rows, citation_rows
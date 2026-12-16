"""Evaluate saved retrieval records without calling the retrieval service."""

from collections import Counter, defaultdict
from collections.abc import Mapping, Sequence
from statistics import fmean
from typing import Any

from app.evaluation.dataset_models import FrozenDataset
from app.evaluation.retrieval_metrics import metrics_at_k

DEFAULT_KS = (1, 3, 5, 10)
METRIC_NAMES = ("hit_rate", "precision", "recall", "mrr", "ndcg")


def evaluate_retrieval(
    dataset: FrozenDataset,
    records: Sequence[Mapping[str, Any]],
    ks: Sequence[int] = DEFAULT_KS,
) -> tuple[dict[str, Any], list[dict[str, Any]]]:
    if not ks or any(type(k) is not int or k <= 0 for k in ks):
        raise ValueError("ks must contain positive integers.")

    cases = {case.case_id: case for case in dataset.snapshot.cases}
    status_counts = Counter()
    grouped: dict[str, dict[int, dict[str, list[float]]]] = defaultdict(
        lambda: {
            k: {name: [] for name in METRIC_NAMES}
            for k in ks
        }
    )
    case_rows = []

    for record in records:
        case_id = record.get("case_id")
        if case_id not in cases:
            raise ValueError(f"Retrieval record references unknown case {case_id!r}.")
        case = cases[case_id]
        status = str(record.get("status", "missing"))
        status_counts[status] += 1

        row = {
            "case_id": case_id,
            "language": record.get("language"),
            "status": status,
            "metrics": {},
        }
        if status != "ok":
            case_rows.append(row)
            continue

        if record.get("dataset_sha256") != dataset.sha256:
            raise ValueError(f"{case_id}: retrieval record dataset hash mismatch.")
        if record.get("dataset_version") != dataset.snapshot.dataset_version:
            raise ValueError(f"{case_id}: retrieval record dataset version mismatch.")

        retrieved = record.get("retrieved", [])
        if not isinstance(retrieved, list):
            raise ValueError(f"{case_id}: retrieved must be a list.")
        retrieved_ids = [item.get("chunk_id") for item in retrieved]
        if any(not isinstance(cid, str) or not cid for cid in retrieved_ids):
            raise ValueError(f"{case_id}: each retrieved result requires chunk_id.")
        if len(retrieved_ids) != len(set(retrieved_ids)):
            raise ValueError(f"{case_id}: duplicate retrieved chunk IDs.")

        row["retrieved_count"] = len(retrieved_ids)
        if case.category in {"direct_answerable", "multi_chunk"}:
            keys = (
                "overall: all",
                f"category: {case.category}",
                f"language: {record.get('language')}",
            )
            for k in ks:
                values = metrics_at_k(
                    retrieved_ids,
                    set(case.gold_chunk_ids),
                    case.relevance_grades,
                    k,
                )
                row["metrics"][str(k)] = values
                for key in keys:
                    for name, value in values.items():
                        grouped[key][k][name].append(value)
        case_rows.append(row)

    answerable_variants = sum(
        1 for row in case_rows
        if row["status"] == "ok"
        and cases[row["case_id"]].category in {"direct_answerable", "multi_chunk"}
    )
    groups = {}
    for group, by_k in grouped.items():
        groups[group] = {
            "variants": len(by_k[ks[0]][METRIC_NAMES[0]]),
            "at_k": {
                str(k): {
                    name: fmean(by_k[k][name]) if by_k[k][name] else None
                    for name in METRIC_NAMES
                }
                for k in ks
            },
        }

    report = {
        "dataset_version": dataset.snapshot.dataset_version,
        "dataset_sha256": dataset.sha256,
        "case_count": dataset.snapshot.case_count,
        "retrieval_records": len(records),
        "status_counts": dict(sorted(status_counts.items())),
        "answerable_variants_scored": answerable_variants,
        "k_values": list(ks),
        "groups": groups,
        "generation_invoked": False,
        "indexing_invoked": False,
    }
    return report, case_rows
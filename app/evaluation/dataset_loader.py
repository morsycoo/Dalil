"""Load and validate the frozen dataset and JSONL inputs."""

import hashlib
import json
from pathlib import Path
from typing import Any

from app.evaluation.dataset_models import DatasetSnapshot, FrozenDataset


def canonical_dataset_hash(snapshot: dict[str, Any]) -> str:
    canonical = json.dumps(
        snapshot,
        ensure_ascii=False,
        sort_keys=True,
        separators=(",", ":"),
    )
    return hashlib.sha256(canonical.encode("utf-8")).hexdigest()


def read_jsonl(path: str | Path) -> list[dict[str, Any]]:
    records = []
    for line_number, line in enumerate(Path(path).read_text(encoding="utf-8").splitlines(), 1):
        if not line.strip():
            continue
        try:
            value = json.loads(line)
        except json.JSONDecodeError as exc:
            raise ValueError(f"{path}:{line_number}: invalid JSON: {exc}") from exc
        if not isinstance(value, dict):
            raise ValueError(f"{path}:{line_number}: each JSONL row must be an object.")
        records.append(value)
    return records


def _read_ids(path: str | Path, field: str) -> dict[str, dict[str, Any]]:
    rows = read_jsonl(path)
    result = {}
    for row in rows:
        identifier = row.get(field)
        if not identifier:
            raise ValueError(f"{path}: row has no {field}.")
        if identifier in result:
            raise ValueError(f"{path}: duplicate {field} {identifier!r}.")
        result[identifier] = row
    return result


def load_dataset(
    path: str | Path,
    chunks_path: str | Path | None = None,
    documents_path: str | Path | None = None,
) -> FrozenDataset:
    payload = json.loads(Path(path).read_text(encoding="utf-8"))
    if not isinstance(payload, dict) or "snapshot" not in payload or "dataset_sha256" not in payload:
        raise ValueError("Dataset file must contain snapshot and dataset_sha256.")

    snapshot_data = payload["snapshot"]
    actual_hash = canonical_dataset_hash(snapshot_data)
    if actual_hash != payload["dataset_sha256"]:
        raise ValueError(
            f"Dataset hash mismatch: expected {payload['dataset_sha256']}, got {actual_hash}."
        )

    snapshot = DatasetSnapshot.from_dict(snapshot_data)
    if chunks_path is not None:
        chunks = _read_ids(chunks_path, "chunk_id")
        documents = (
            _read_ids(documents_path, "document_id")
            if documents_path is not None else None
        )
        for case in snapshot.cases:
            for chunk_id in case.gold_chunk_ids + case.related_chunk_ids:
                if chunk_id not in chunks:
                    raise ValueError(f"{case.case_id}: unknown chunk ID {chunk_id}.")
            if documents is not None:
                expected_docs = {
                    chunks[cid].get("document_id") for cid in case.gold_chunk_ids
                }
                if set(case.gold_document_ids) != expected_docs:
                    raise ValueError(f"{case.case_id}: gold document mapping is invalid.")
                if not set(case.gold_document_ids).issubset(documents):
                    raise ValueError(f"{case.case_id}: unknown gold document ID.")

    return FrozenDataset(snapshot=snapshot, sha256=actual_hash)
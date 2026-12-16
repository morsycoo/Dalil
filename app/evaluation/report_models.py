"""Small report serialization helpers."""

from dataclasses import asdict, dataclass
from typing import Any


@dataclass(frozen=True)
class EvaluationMetadata:
    dataset_version: str
    dataset_sha256: str
    run_id: str | None = None


@dataclass(frozen=True)
class ReportEnvelope:
    report_type: str
    metadata: EvaluationMetadata
    results: dict[str, Any]

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)
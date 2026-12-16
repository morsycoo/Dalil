"""Validated models for the frozen evaluation dataset."""

from dataclasses import dataclass
from typing import Any

VALID_CATEGORIES = {
    "direct_answerable",
    "multi_chunk",
    "unanswerable",
    "weak_match",
}
VALID_LANGUAGES = {"en", "ar", "mixed"}
REQUIRED_CASE_FIELDS = {
    "case_id",
    "category",
    "query_variants",
    "expected_answer",
    "atomic_facts",
    "gold_chunk_ids",
    "gold_document_ids",
    "related_chunk_ids",
    "relevance_grades",
    "expected_abstention",
}


@dataclass(frozen=True)
class EvaluationCase:
    case_id: str
    category: str
    query_variants: dict[str, str]
    expected_answer: str
    atomic_facts: list[str]
    gold_chunk_ids: list[str]
    gold_document_ids: list[str]
    related_chunk_ids: list[str]
    relevance_grades: dict[str, int]
    expected_abstention: bool

    @classmethod
    def from_dict(cls, value: dict[str, Any]) -> "EvaluationCase":
        if not isinstance(value, dict):
            raise ValueError("Each evaluation case must be an object.")
        missing = REQUIRED_CASE_FIELDS - value.keys()
        if missing:
            raise ValueError(f"Missing case fields: {sorted(missing)}")

        case = cls(
            case_id=str(value["case_id"]),
            category=str(value["category"]),
            query_variants=dict(value["query_variants"]),
            expected_answer=str(value["expected_answer"]),
            atomic_facts=list(value["atomic_facts"]),
            gold_chunk_ids=list(value["gold_chunk_ids"]),
            gold_document_ids=list(value["gold_document_ids"]),
            related_chunk_ids=list(value["related_chunk_ids"]),
            relevance_grades=dict(value["relevance_grades"]),
            expected_abstention=value["expected_abstention"],
        )
        case.validate()
        return case

    def validate(self) -> None:
        if not self.case_id.strip():
            raise ValueError("case_id must not be blank.")
        if self.category not in VALID_CATEGORIES:
            raise ValueError(f"{self.case_id}: invalid category {self.category!r}.")
        if not self.query_variants or "en" not in self.query_variants:
            raise ValueError(f"{self.case_id}: an English query is required.")
        if set(self.query_variants) - VALID_LANGUAGES:
            raise ValueError(f"{self.case_id}: unsupported language key.")
        if any(not isinstance(q, str) or not q.strip() for q in self.query_variants.values()):
            raise ValueError(f"{self.case_id}: queries must be non-empty strings.")
        if not self.expected_answer.strip():
            raise ValueError(f"{self.case_id}: expected_answer must not be blank.")
        if any(not isinstance(f, str) or not f.strip() for f in self.atomic_facts):
            raise ValueError(f"{self.case_id}: atomic facts must be non-empty strings.")

        for name, values in (
            ("gold_chunk_ids", self.gold_chunk_ids),
            ("gold_document_ids", self.gold_document_ids),
            ("related_chunk_ids", self.related_chunk_ids),
        ):
            if any(not isinstance(item, str) or not item.strip() for item in values):
                raise ValueError(f"{self.case_id}: {name} must contain non-empty strings.")
            if len(values) != len(set(values)):
                raise ValueError(f"{self.case_id}: duplicate IDs in {name}.")

        if set(self.gold_chunk_ids) & set(self.related_chunk_ids):
            raise ValueError(f"{self.case_id}: gold and related IDs overlap.")

        expected_grade_ids = set(self.gold_chunk_ids + self.related_chunk_ids)
        if set(self.relevance_grades) != expected_grade_ids:
            raise ValueError(f"{self.case_id}: relevance grade keys do not match evidence IDs.")
        if any(type(grade) is not int or grade not in {0, 1, 2, 3}
               for grade in self.relevance_grades.values()):
            raise ValueError(f"{self.case_id}: grades must be integers from 0 through 3.")

        should_abstain = self.category in {"unanswerable", "weak_match"}
        if type(self.expected_abstention) is not bool or self.expected_abstention != should_abstain:
            raise ValueError(f"{self.case_id}: expected_abstention conflicts with category.")

        if self.category == "direct_answerable":
            if not self.gold_chunk_ids or self.related_chunk_ids or not self.atomic_facts:
                raise ValueError(f"{self.case_id}: invalid direct-answerable evidence.")
            if any(self.relevance_grades[cid] != 3 for cid in self.gold_chunk_ids):
                raise ValueError(f"{self.case_id}: direct gold chunks require grade 3.")
        elif self.category == "multi_chunk":
            if len(self.gold_chunk_ids) < 2 or self.related_chunk_ids or not self.atomic_facts:
                raise ValueError(f"{self.case_id}: invalid multi-chunk evidence.")
            if any(self.relevance_grades[cid] != 2 for cid in self.gold_chunk_ids):
                raise ValueError(f"{self.case_id}: multi-chunk gold chunks require grade 2.")
        elif self.category == "unanswerable":
            if self.gold_chunk_ids or self.related_chunk_ids or self.gold_document_ids or self.atomic_facts:
                raise ValueError(f"{self.case_id}: unanswerable cases must not have gold evidence.")
        elif self.category == "weak_match":
            if self.gold_chunk_ids or self.gold_document_ids or not self.related_chunk_ids or self.atomic_facts:
                raise ValueError(f"{self.case_id}: invalid weak-match evidence.")
            if any(self.relevance_grades[cid] != 1 for cid in self.related_chunk_ids):
                raise ValueError(f"{self.case_id}: weak-match related chunks require grade 1.")


@dataclass(frozen=True)
class DatasetSnapshot:
    dataset_name: str
    dataset_version: str
    corpus: dict[str, Any]
    case_count: int
    cases: list[EvaluationCase]

    @classmethod
    def from_dict(cls, value: dict[str, Any]) -> "DatasetSnapshot":
        if not isinstance(value, dict):
            raise ValueError("Dataset snapshot must be an object.")
        cases = [EvaluationCase.from_dict(item) for item in value.get("cases", [])]
        snapshot = cls(
            dataset_name=str(value["dataset_name"]),
            dataset_version=str(value["dataset_version"]),
            corpus=dict(value["corpus"]),
            case_count=int(value["case_count"]),
            cases=cases,
        )
        if snapshot.case_count != len(snapshot.cases):
            raise ValueError("case_count does not match the cases list.")
        ids = [case.case_id for case in snapshot.cases]
        if len(ids) != len(set(ids)):
            raise ValueError("Dataset case IDs must be unique.")
        return snapshot


@dataclass(frozen=True)
class FrozenDataset:
    snapshot: DatasetSnapshot
    sha256: str
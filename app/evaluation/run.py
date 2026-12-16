"""Command-line runner for saved evaluation inputs."""

import argparse
import json
from pathlib import Path
from typing import Any

from app.evaluation.dataset_loader import load_dataset, read_jsonl
from app.evaluation.generation_evaluator import evaluate_generation
from app.evaluation.retrieval_evaluator import evaluate_retrieval

PROJECT_ROOT = Path(__file__).resolve().parents[2]


def _write_json(path: Path, value: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = path.with_suffix(path.suffix + ".tmp")
    temporary.write_text(
        json.dumps(value, ensure_ascii=False, indent=2, sort_keys=True) + "\n",
        encoding="utf-8",
    )
    temporary.replace(path)


def _write_jsonl(path: Path, rows: list[dict[str, Any]]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = path.with_suffix(path.suffix + ".tmp")
    temporary.write_text(
        "".join(json.dumps(row, ensure_ascii=False, sort_keys=True) + "\n" for row in rows),
        encoding="utf-8",
    )
    temporary.replace(path)


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--dataset",
        default="data/evaluation/ground_truth_v1.json",
        help="Frozen dataset JSON path, relative to the project root by default.",
    )
    parser.add_argument(
        "--retrieval",
        default="reports/section_6/retrieval_run.jsonl",
        help="Saved retrieval JSONL path.",
    )
    parser.add_argument(
        "--generation",
        default=None,
        help="Optional saved generation JSONL path; no generation is invoked.",
    )
    parser.add_argument(
        "--output-dir",
        default="reports/section_6",
        help="Directory for evaluation reports.",
    )
    args = parser.parse_args()

    def resolve(value: str) -> Path:
        path = Path(value)
        return path if path.is_absolute() else PROJECT_ROOT / path

    dataset = load_dataset(
        resolve(args.dataset),
        chunks_path=PROJECT_ROOT / "data/knowledge_base/processed/chunks.jsonl",
        documents_path=PROJECT_ROOT / "data/knowledge_base/processed/documents.jsonl",
    )
    retrieval_records = read_jsonl(resolve(args.retrieval))
    retrieval_report, retrieval_cases = evaluate_retrieval(dataset, retrieval_records)
    output_dir = resolve(args.output_dir)
    _write_json(output_dir / "retrieval_evaluation.json", retrieval_report)
    _write_jsonl(output_dir / "retrieval_case_results.jsonl", retrieval_cases)

    print("Dataset version:", dataset.snapshot.dataset_version)
    print("Dataset SHA-256:", dataset.sha256)
    print("Retrieval records:", len(retrieval_records))
    print("Retrieval statuses:", retrieval_report["status_counts"])
    print("Answerable variants scored:", retrieval_report["answerable_variants_scored"])
    print("Retrieval evaluation report:", output_dir / "retrieval_evaluation.json")
    print("Retrieval case results:", output_dir / "retrieval_case_results.jsonl")
    print("Generation invoked: No")
    print("Indexing invoked: No")

    if args.generation:
        generation_records = read_jsonl(resolve(args.generation))
        generation_report, generation_cases, citation_rows = evaluate_generation(
            dataset, generation_records
        )
        _write_json(output_dir / "generation_evaluation.json", generation_report)
        _write_jsonl(output_dir / "generation_case_results.jsonl", generation_cases)
        _write_jsonl(output_dir / "citation_review.jsonl", citation_rows)
        _write_json(
            output_dir / "abstention_confusion_matrix.json",
            generation_report["abstention_confusion_matrix"],
        )
        print("Generation records:", len(generation_records))
        print("Generation evaluation report:", output_dir / "generation_evaluation.json")
    else:
        print("Generation evaluation: skipped; no saved generation JSONL was supplied.")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
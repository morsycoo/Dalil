"""Citation structure and manually reviewed claim coverage."""

from collections.abc import Iterable, Mapping


def validate_citations(
    evidence_ids: Iterable[str],
    citations: Iterable[Mapping[str, object]],
) -> dict[str, object]:
    evidence = list(evidence_ids)
    citations = list(citations)
    citation_ids = [str(row.get("evidence_id", "")) for row in citations]
    schema_ok = all(
        row.get("evidence_id")
        and isinstance(row.get("file_name"), str)
        and bool(row.get("file_name", "").strip())
        and isinstance(row.get("section_path"), list)
        and bool(row.get("section_path"))
        and all(isinstance(part, str) and part.strip() for part in row["section_path"])
        for row in citations
    )
    unique = len(citation_ids) == len(set(citation_ids))
    membership = set(citation_ids).issubset(set(evidence))
    return {
        "schema_valid": bool(schema_ok),
        "unique_ids": unique,
        "evidence_membership": membership,
        "valid": bool(schema_ok and unique and membership),
        "citation_count": len(citations),
    }


def claim_citation_coverage(claim_reviews: Iterable[Mapping[str, object]]) -> dict[str, object]:
    rows = list(claim_reviews)
    covered = sum(bool(row.get("citation_support")) for row in rows)
    return {
        "claims": len(rows),
        "claims_with_citation_support": covered,
        "coverage": covered / len(rows) if rows else None,
    }
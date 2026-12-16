"""Metrics based on explicit human review fields."""

from collections.abc import Iterable, Mapping


def fact_coverage(present_facts: int, total_facts: int) -> float:
    if total_facts < 0 or present_facts < 0 or present_facts > total_facts:
        raise ValueError("Fact counts must satisfy 0 <= present_facts <= total_facts.")
    return present_facts / total_facts if total_facts else 1.0


def mean_rubric_score(reviews: Iterable[Mapping[str, object]]) -> float | None:
    values = []
    for review in reviews:
        score = review.get("score")
        maximum = review.get("max_score")
        if score is None or maximum is None:
            continue
        if not isinstance(score, (int, float)) or not isinstance(maximum, (int, float)):
            raise ValueError("Rubric scores must be numeric.")
        if maximum <= 0 or score < 0 or score > maximum:
            raise ValueError("Rubric score is outside its valid range.")
        values.append(float(score) / float(maximum))
    return sum(values) / len(values) if values else None


def manual_fact_summary(facts: Iterable[Mapping[str, object]]) -> dict[str, object]:
    rows = list(facts)
    present = sum(bool(row.get("in_answer")) for row in rows)
    supported = sum(bool(row.get("supported_by_cited_source")) for row in rows)
    return {
        "total_facts": len(rows),
        "present_in_answer": present,
        "supported_by_cited_source": supported,
        "answer_coverage": fact_coverage(present, len(rows)),
        "citation_support_coverage": fact_coverage(supported, len(rows)),
    }
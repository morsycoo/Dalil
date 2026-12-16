from app.evaluation.citation_metrics import (
    claim_citation_coverage,
    validate_citations,
)


def citation(evidence_id="E1"):
    return {
        "evidence_id": evidence_id,
        "file_name": "README.md",
        "section_path": ["Guide", "Overview"],
    }


def test_valid_citation_matches_answer_evidence():
    result = validate_citations(["E1"], [citation()])
    assert result["valid"] is True


def test_unknown_evidence_id_is_invalid():
    result = validate_citations(["E1"], [citation("E2")])
    assert result["evidence_membership"] is False
    assert result["valid"] is False


def test_claim_citation_coverage():
    result = claim_citation_coverage([
        {"citation_support": True},
        {"citation_support": False},
    ])
    assert result["coverage"] == 0.5
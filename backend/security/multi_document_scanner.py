from collections import Counter
from pathlib import Path

from security.document_scanner import scan_document


VERDICT_PRIORITY = {
    "SAFE": 0,
    "LOW_RISK": 1,
    "REVIEW_REQUIRED": 2,
    "HIGH_RISK": 3,
}


def _highest_verdict(verdicts):
    if not verdicts:
        return "SAFE"

    return max(
        verdicts,
        key=lambda verdict: VERDICT_PRIORITY.get(verdict, 0),
    )


def scan_multiple_documents(file_paths, enabled_guardrails=None):
    """
    Scan multiple documents and return combined and per-file results.

    Existing scan_document() behavior remains unchanged.
    Sensitive values remain masked because this function only combines
    the existing scanner results.
    """
    file_paths = [Path(file_path) for file_path in file_paths]

    if not file_paths:
        raise ValueError("At least one document is required.")

    combined_severity_counts = Counter()
    combined_category_counts = Counter()
    combined_finding_counts = Counter()

    file_results = []
    all_findings = []
    verdicts = []

    for file_path in file_paths:
        result = scan_document(
            str(file_path),
            enabled_guardrails,
        )

        verdicts.append(result["verdict"])

        combined_severity_counts.update({
            "critical": result["summary"].get("critical", 0),
            "high": result["summary"].get("high", 0),
            "medium": result["summary"].get("medium", 0),
            "low": result["summary"].get("low", 0),
        })

        combined_category_counts.update(
            result.get("category_counts", {})
        )

        combined_finding_counts.update(
            result.get("finding_counts", {})
        )

        findings = []

        for finding in result.get("findings", []):
            finding_copy = {
                **finding,
                "location": {
                    **finding.get("location", {}),
                    "file": file_path.name,
                },
            }

            findings.append(finding_copy)
            all_findings.append(finding_copy)

        file_results.append({
            "filename": file_path.name,
            "verdict": result["verdict"],
            "summary": result["summary"],
            "category_counts": result.get(
                "category_counts",
                {},
            ),
            "finding_counts": result.get(
                "finding_counts",
                {},
            ),
            "scan": result["scan"],
            "findings": findings,
        })

    summary = {
        "files_scanned": len(file_results),
        "total_findings": len(all_findings),
        "critical": combined_severity_counts.get(
            "critical",
            0,
        ),
        "high": combined_severity_counts.get("high", 0),
        "medium": combined_severity_counts.get(
            "medium",
            0,
        ),
        "low": combined_severity_counts.get("low", 0),
    }

    return {
        "verdict": _highest_verdict(verdicts),
        "summary": summary,
        "category_counts": dict(
            combined_category_counts
        ),
        "finding_counts": dict(
            combined_finding_counts
        ),
        "files": file_results,
        "findings": all_findings,
    }

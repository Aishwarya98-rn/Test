from collections import Counter

from security.file_extractors import extract_file
from security.detectors import scan_cells

DEFAULT_GUARDRAILS = {
    "pii": True,
    "financial": True,
    "authentication": True,
    "api_secrets": True,
}


CATEGORY_DETECTORS = {
    "pii": (
        "email",
        "phone",
        "pan",
        "aadhaar",
        "dob",
        "passport",
    ),
    "financial": (
        "credit_card",
        "ifsc",
        "upi",
        "bank_account",
    ),
    "authentication": (
        "password",
        "pin",
        "otp",
    ),
    "api_secrets": (
        "api_key",
        "secret",
        "jwt",
        "aws_access_key",
        "private_key",
    ),
}


FINDING_CATEGORIES = {
    "EMAIL": "PII",
    "PHONE": "PII",
    "PAN": "PII",
    "AADHAAR": "PII",
    "DOB": "PII",
    "PASSPORT": "PII",
    "CREDIT_CARD": "FINANCIAL",
    "IFSC": "FINANCIAL",
    "UPI_ID": "FINANCIAL",
    "BANK_ACCOUNT": "FINANCIAL",    
    "PASSWORD": "AUTHENTICATION",
    "PIN": "AUTHENTICATION",
    "OTP": "AUTHENTICATION",
    "JWT": "API_SECRETS",
    "AWS_ACCESS_KEY": "API_SECRETS",
    "PRIVATE_KEY": "API_SECRETS",
    "API_KEY": "API_SECRETS",
    "SECRET": "API_SECRETS",
}


def _expand_category_guardrails(category_guardrails):
    detector_guardrails = {
        detector_name: False
        for detectors in CATEGORY_DETECTORS.values()
        for detector_name in detectors
    }

    for category_name, detector_names in CATEGORY_DETECTORS.items():
        if not category_guardrails.get(category_name, False):
            continue

        for detector_name in detector_names:
            detector_guardrails[detector_name] = True

    return detector_guardrails


def _calculate_verdict(severity_counts, requires_review=False):
    if severity_counts.get("critical", 0) > 0:
        return "HIGH_RISK"

    if severity_counts.get("high", 0) > 0:
        return "REVIEW_REQUIRED"

    if requires_review:
        return "REVIEW_REQUIRED"

    if severity_counts.get("medium", 0) > 0:
        return "REVIEW_REQUIRED"

    if severity_counts.get("low", 0) > 0:
        return "LOW_RISK"

    return "SAFE"


def scan_document(file_path, enabled_guardrails=None):
    if enabled_guardrails is None:
        enabled_guardrails = dict(DEFAULT_GUARDRAILS)

    detector_guardrails = _expand_category_guardrails(
        enabled_guardrails
    )

    extraction = extract_file(file_path)

    file_type = extraction["file_type"]

    if file_type in ("csv", "xlsx"):
        scan_items = extraction["cells"]

    elif file_type == "pdf":
        scan_items = extraction["pages"]

    else:
        raise ValueError(
            f"Unsupported extracted file type: {file_type}"
        )

    findings = scan_cells(
        scan_items,
        detector_guardrails,
    )

    severity_counts = Counter(
        finding["severity"]
        for finding in findings
    )

    finding_counts = Counter(
        finding["type"]
        for finding in findings
    )

    category_counts = Counter(
        FINDING_CATEGORIES.get(
            finding["type"],
            "OTHER",
        )
        for finding in findings
    )

    requires_review = bool(
        file_type == "pdf"
        and extraction.get("requires_ocr")
    )

    verdict = _calculate_verdict(
        severity_counts,
        requires_review=requires_review,
    )

    summary = {
        "total_findings": len(findings),
        "critical": severity_counts.get("critical", 0),
        "high": severity_counts.get("high", 0),
        "medium": severity_counts.get("medium", 0),
        "low": severity_counts.get("low", 0),
    }

    scan_metadata = {
        "file_type": file_type,
        "enabled_guardrails": sum(
            1
            for enabled in enabled_guardrails.values()
            if enabled
        ),
    }

    if file_type == "csv":
        scan_metadata["records_scanned"] = extraction[
            "records_scanned"
        ]
        scan_metadata["encoding"] = extraction["encoding"]

    elif file_type == "xlsx":
        scan_metadata["records_scanned"] = extraction[
            "records_scanned"
        ]
        scan_metadata["sheets_scanned"] = extraction[
            "sheets_scanned"
        ]

    elif file_type == "pdf":
        scan_metadata["pages_scanned"] = extraction[
            "pages_scanned"
        ]
        scan_metadata["pages_with_text"] = extraction[
            "pages_with_text"
        ]
        scan_metadata["pages_without_text"] = extraction[
            "pages_without_text"
        ]
        scan_metadata["requires_ocr"] = extraction[
            "requires_ocr"
        ]

    return {
        "verdict": verdict,
        "summary": summary,
       "category_counts": dict(category_counts),
        "finding_counts": dict(finding_counts),
        "scan": scan_metadata,
        "findings": findings,
    }

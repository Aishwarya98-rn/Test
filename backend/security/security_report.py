from pathlib import Path

from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter

from security.document_scanner import FINDING_CATEGORIES


HEADER_FILL = PatternFill(
    fill_type="solid",
    fgColor="1F4E78",
)

HEADER_FONT = Font(
    color="FFFFFF",
    bold=True,
)

SEVERITY_FILLS = {
    "critical": PatternFill(
        fill_type="solid",
        fgColor="F4CCCC",
    ),
    "high": PatternFill(
        fill_type="solid",
        fgColor="FCE5CD",
    ),
    "medium": PatternFill(
        fill_type="solid",
        fgColor="FFF2CC",
    ),
    "low": PatternFill(
        fill_type="solid",
        fgColor="D9EAD3",
    ),
}


def _style_header(worksheet):
    for cell in worksheet[1]:
        cell.fill = HEADER_FILL
        cell.font = HEADER_FONT
        cell.alignment = Alignment(
            horizontal="center",
            vertical="center",
        )

    worksheet.row_dimensions[1].height = 24


def _auto_size_columns(
    worksheet,
    maximum_width=45,
):
    for column_cells in worksheet.columns:
        width = 0

        column_letter = get_column_letter(
            column_cells[0].column
        )

        for cell in column_cells:
            value = (
                ""
                if cell.value is None
                else str(cell.value)
            )

            width = max(
                width,
                len(value),
            )

        worksheet.column_dimensions[
            column_letter
        ].width = min(
            width + 2,
            maximum_width,
        )


def _build_location(location):
    """
    Build a readable location while keeping the individual location
    columns in the report.

    Examples:
    - Sheet: Employees, Row: 14, Column: Aadhaar
    - Row: 8, Column: Password
    - Page: 3
    """
    location_parts = []

    sheet = location.get("sheet")
    page = location.get("page")
    row = location.get("row")
    column = location.get("column")

    if sheet not in (None, ""):
        location_parts.append(
            f"Sheet: {sheet}"
        )

    if page not in (None, ""):
        location_parts.append(
            f"Page: {page}"
        )

    if row not in (None, ""):
        location_parts.append(
            f"Row: {row}"
        )

    if column not in (None, ""):
        location_parts.append(
            f"Column: {column}"
        )

    return ", ".join(location_parts) or "Location unavailable"


def _apply_severity_formatting(
    worksheet,
    severity_column,
    start_row=2,
):
    for row_number in range(
        start_row,
        worksheet.max_row + 1,
    ):
        cell = worksheet.cell(
            row=row_number,
            column=severity_column,
        )

        severity = str(
            cell.value or ""
        ).strip().lower()

        fill = SEVERITY_FILLS.get(
            severity
        )

        if fill:
            cell.fill = fill
            cell.font = Font(bold=True)


def generate_security_report(
    scan_result,
    output_path,
):
    """
    Generate a masked Excel security report from a multi-file scan.

    Raw sensitive values are never written. The report uses only the
    scanner's masked_value field.
    """
    output_path = Path(output_path)

    workbook = Workbook()

    summary = scan_result.get(
        "summary",
        {},
    )

    category_counts = scan_result.get(
        "category_counts",
        {},
    )

    finding_counts = scan_result.get(
        "finding_counts",
        {},
    )

    findings = scan_result.get(
        "findings",
        [],
    )

    file_results = scan_result.get(
        "files",
        [],
    )

    # ---------------------------------------------------------
    # Sheet 1: Scan Summary
    # ---------------------------------------------------------
    summary_sheet = workbook.active
    summary_sheet.title = "Scan Summary"

    summary_sheet.append([
        "Metric",
        "Value",
    ])

    summary_rows = [
        (
            "Overall Verdict",
            scan_result.get(
                "verdict",
                "SAFE",
            ),
        ),
        (
            "Files Scanned",
            summary.get(
                "files_scanned",
                0,
            ),
        ),
        (
            "Total Findings",
            summary.get(
                "total_findings",
                0,
            ),
        ),
        (
            "Critical",
            summary.get(
                "critical",
                0,
            ),
        ),
        (
            "High",
            summary.get(
                "high",
                0,
            ),
        ),
        (
            "Medium",
            summary.get(
                "medium",
                0,
            ),
        ),
        (
            "Low",
            summary.get(
                "low",
                0,
            ),
        ),
        (
            "PII Findings",
            category_counts.get(
                "PII",
                0,
            ),
        ),
        (
            "Financial Findings",
            category_counts.get(
                "FINANCIAL",
                0,
            ),
        ),
        (
            "Authentication Findings",
            category_counts.get(
                "AUTHENTICATION",
                0,
            ),
        ),
        (
            "API Keys & Secrets Findings",
            category_counts.get(
                "API_SECRETS",
                0,
            ),
        ),
        (
            "Detailed Finding Locations",
            (
                'See the "Detailed Findings" sheet for '
                "masked values and source locations."
            ),
        ),
    ]

    for metric, value in summary_rows:
        summary_sheet.append([
            metric,
            value,
        ])

    _style_header(summary_sheet)

    summary_sheet.freeze_panes = "A2"
    summary_sheet.auto_filter.ref = (
        summary_sheet.dimensions
    )

    summary_sheet.column_dimensions[
        "A"
    ].width = 34

    summary_sheet.column_dimensions[
        "B"
    ].width = 68

    summary_sheet["B13"].alignment = Alignment(
        wrap_text=True,
        vertical="top",
    )

    # ---------------------------------------------------------
    # Sheet 2: Files Scanned
    # ---------------------------------------------------------
    files_sheet = workbook.create_sheet(
        "Files Scanned"
    )

    files_sheet.append([
        "Filename",
        "File Type",
        "Verdict",
        "Total Findings",
        "Critical",
        "High",
        "Medium",
        "Low",
        "PII",
        "Financial",
        "Authentication",
        "API Keys & Secrets",
        "Records Scanned",
        "Sheets Scanned",
        "Pages Scanned",
        "Requires OCR",
    ])

    for file_result in file_results:
        file_summary = file_result.get(
            "summary",
            {},
        )

        file_category_counts = (
            file_result.get(
                "category_counts",
                {},
            )
        )

        scan_metadata = file_result.get(
            "scan",
            {},
        )

        files_sheet.append([
            file_result.get("filename"),
            scan_metadata.get(
                "file_type"
            ),
            file_result.get(
                "verdict"
            ),
            file_summary.get(
                "total_findings",
                0,
            ),
            file_summary.get(
                "critical",
                0,
            ),
            file_summary.get(
                "high",
                0,
            ),
            file_summary.get(
                "medium",
                0,
            ),
            file_summary.get(
                "low",
                0,
            ),
            file_category_counts.get(
                "PII",
                0,
            ),
            file_category_counts.get(
                "FINANCIAL",
                0,
            ),
            file_category_counts.get(
                "AUTHENTICATION",
                0,
            ),
            file_category_counts.get(
                "API_SECRETS",
                0,
            ),
            scan_metadata.get(
                "records_scanned"
            ),
            scan_metadata.get(
                "sheets_scanned"
            ),
            scan_metadata.get(
                "pages_scanned"
            ),
            scan_metadata.get(
                "requires_ocr"
            ),
        ])

    _style_header(files_sheet)

    files_sheet.freeze_panes = "A2"
    files_sheet.auto_filter.ref = (
        files_sheet.dimensions
    )

    _auto_size_columns(
        files_sheet
    )

    # ---------------------------------------------------------
    # Sheet 3: Finding Type Summary
    # ---------------------------------------------------------
    types_sheet = workbook.create_sheet(
        "Finding Type Summary"
    )

    types_sheet.append([
        "Finding Type",
        "Category",
        "Count",
    ])

    for finding_type, count in sorted(
        finding_counts.items()
    ):
        types_sheet.append([
            finding_type,
            FINDING_CATEGORIES.get(
                finding_type,
                "OTHER",
            ),
            count,
        ])

    _style_header(types_sheet)

    types_sheet.freeze_panes = "A2"
    types_sheet.auto_filter.ref = (
        types_sheet.dimensions
    )

    _auto_size_columns(
        types_sheet
    )

    # ---------------------------------------------------------
    # Sheet 4: Detailed Findings
    # ---------------------------------------------------------
    findings_sheet = workbook.create_sheet(
        "Detailed Findings"
    )

    findings_sheet.append([
        "Filename",
        "File Type",
        "Category",
        "Sensitive Information",
        "Severity",
        "Masked Value",
        "Location",
    ])

    file_types = {
        file_result.get(
            "filename"
        ): file_result.get(
            "scan",
            {},
        ).get(
            "file_type"
        )
        for file_result in file_results
    }

    for finding in findings:
        location = finding.get(
            "location",
            {},
        )

        filename = location.get(
            "file"
        )

        finding_type = finding.get(
            "type"
        )

        findings_sheet.append([
            filename,
            file_types.get(
                filename
            ),
            FINDING_CATEGORIES.get(
                finding_type,
                "OTHER",
            ),
            finding_type,
            finding.get(
                "severity"
            ),
            finding.get(
                "masked_value"
            ),
            _build_location(
                location
            ),
        ])

    _style_header(findings_sheet)

    findings_sheet.freeze_panes = "A2"
    findings_sheet.auto_filter.ref = (
        findings_sheet.dimensions
    )

    _apply_severity_formatting(
        findings_sheet,
        severity_column=5,
    )

    _auto_size_columns(
        findings_sheet,
        maximum_width=60,
    )

    findings_sheet.column_dimensions[
        "F"
    ].width = 32

    findings_sheet.column_dimensions[
        "G"
    ].width = 52

    for row in findings_sheet.iter_rows(
        min_row=2,
        max_row=findings_sheet.max_row,
    ):
        for cell in row:
            cell.alignment = Alignment(
                vertical="top",
                wrap_text=True,
            )

    # Make detailed findings the active sheet when Excel opens.
    workbook.active = workbook.sheetnames.index(
        "Detailed Findings"
    )

    workbook.save(output_path)

    return str(output_path)

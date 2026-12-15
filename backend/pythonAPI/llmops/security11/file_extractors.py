from pathlib import Path

import pandas as pd
from langchain_community.document_loaders.pdf import PyPDFLoader


CSV_ENCODINGS = (
    "utf-8",
    "utf-8-sig",
    "cp1252",
    "latin-1",
)


def _clean_value(value):
    """Convert dataframe values into scanner-friendly strings."""
    if pd.isna(value):
        return None

    value = str(value).strip()
    return value if value else None


def extract_csv(file_path):
    """
    Extract individual CSV cells while preserving row and column location.
    Row 1 is treated as the header, so data begins at row 2.
    """
    file_path = Path(file_path)

    dataframe = None
    last_error = None
    used_encoding = None

    for encoding in CSV_ENCODINGS:
        try:
            dataframe = pd.read_csv(
                file_path,
                encoding=encoding,
                low_memory=False,
                dtype=str,
                keep_default_na=False,
            )
            used_encoding = encoding
            break
        except UnicodeDecodeError as exc:
            last_error = exc

    if dataframe is None:
        raise ValueError(
            f"Unable to read CSV {file_path.name}: {last_error}"
        )

    cells = []

    for dataframe_index, row in dataframe.iterrows():
        row_number = int(dataframe_index) + 2

        for column, value in row.items():
            cleaned_value = _clean_value(value)

            if cleaned_value is None:
                continue

            cells.append(
                {
                    "text": cleaned_value,
                    "location": {
                        "file": file_path.name,
                        "sheet": None,
                        "row": row_number,
                        "column": str(column),
                    },
                }
            )

    return {
        "file_type": "csv",
        "encoding": used_encoding,
        "records_scanned": len(dataframe),
        "cells": cells,
    }


def extract_xlsx(file_path):
    """
    Extract individual XLSX cells from every worksheet while
    preserving sheet, row and column location.
    """
    file_path = Path(file_path)

    workbook = pd.ExcelFile(
        file_path,
        engine="openpyxl",
    )

    cells = []
    total_rows = 0

    for sheet_name in workbook.sheet_names:
        dataframe = pd.read_excel(
            workbook,
            sheet_name=sheet_name,
            dtype=str,
            keep_default_na=False,
        )

        total_rows += len(dataframe)

        for dataframe_index, row in dataframe.iterrows():
            row_number = int(dataframe_index) + 2

            for column, value in row.items():
                cleaned_value = _clean_value(value)

                if cleaned_value is None:
                    continue

                cells.append(
                    {
                        "text": cleaned_value,
                        "location": {
                            "file": file_path.name,
                            "sheet": sheet_name,
                            "row": row_number,
                            "column": str(column),
                        },
                    }
                )

    return {
        "file_type": "xlsx",
        "sheets_scanned": len(workbook.sheet_names),
        "records_scanned": total_rows,
        "cells": cells,
    }


def extract_pdf(file_path):
    """
    Extract text from a text-based PDF while preserving page numbers.

    OCR is deliberately not performed here yet. If one or more pages
    contain no extractable text, that fact is reported to the caller.
    """
    file_path = Path(file_path)

    documents = PyPDFLoader(str(file_path)).load()

    pages = []
    pages_without_text = []

    for page_number, document in enumerate(documents, start=1):
        text = (document.page_content or "").strip()

        if not text:
            pages_without_text.append(page_number)
            continue

        pages.append(
            {
                "text": text,
                "location": {
                    "file": file_path.name,
                    "page": page_number,
                },
            }
        )

    return {
        "file_type": "pdf",
        "pages_scanned": len(documents),
        "pages_with_text": len(pages),
        "pages_without_text": pages_without_text,
        "requires_ocr": bool(pages_without_text),
        "pages": pages,
    }


def extract_file(file_path):
    """Dispatch a supported file to the correct security extractor."""
    file_path = Path(file_path)

    extension = file_path.suffix.lower()

    if extension == ".csv":
        return extract_csv(file_path)

    if extension == ".xlsx":
        return extract_xlsx(file_path)

    if extension == ".pdf":
        return extract_pdf(file_path)

    raise ValueError(
        f"Unsupported document type: {extension}. "
        "Supported types are .csv, .xlsx and .pdf."
    )

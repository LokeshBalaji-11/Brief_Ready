import io
import xml.etree.ElementTree as ET
import zipfile
from typing import Any

from fastapi import HTTPException, status
from pypdf import PdfReader

MAX_FILE_SIZE = 5 * 1024 * 1024  # 5 MB

def extract_file_content(file_bytes: bytes, filename: str, content_type: str | None) -> dict[str, Any]:
    if len(file_bytes) > MAX_FILE_SIZE:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="File size exceeds 5 MB limit",
        )

    fname_lower = filename.lower()
    is_pdf = fname_lower.endswith(".pdf") or content_type == "application/pdf"
    is_docx = fname_lower.endswith(".docx") or content_type == "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    is_txt = fname_lower.endswith(".txt") or content_type == "text/plain" or content_type is None

    if not (is_pdf or is_docx or is_txt):
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail="Unsupported file type. Allowed: PDF, DOCX, TXT",
        )

    if is_pdf:
        return _extract_pdf(file_bytes)
    elif is_docx:
        return _extract_docx(file_bytes)
    else:
        return _extract_txt(file_bytes)

def _extract_pdf(file_bytes: bytes) -> dict[str, Any]:
    try:
        reader = PdfReader(io.BytesIO(file_bytes))
        pages = []
        full_text_parts = []
        total_text_len = 0

        for idx, page in enumerate(reader.pages, 1):
            p_text = page.extract_text() or ""
            pages.append({"page_number": idx, "text": p_text})
            full_text_parts.append(p_text)
            total_text_len += len(p_text.strip())

        full_text = "\n".join(full_text_parts)

        if len(reader.pages) > 0 and total_text_len < 10:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="UNSUPPORTED_SCANNED_PDF: Scanned or image-only PDFs are not supported (no OCR available).",
            )

        return {"text": full_text, "pages": pages}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Failed to parse PDF file: {e}",
        ) from e

def _extract_docx(file_bytes: bytes) -> dict[str, Any]:
    try:
        with zipfile.ZipFile(io.BytesIO(file_bytes)) as zf:
            if "word/document.xml" not in zf.namelist():
                raise ValueError("Invalid DOCX structure: missing word/document.xml")
            xml_content = zf.read("word/document.xml")
            
        root = ET.fromstring(xml_content)
        paragraphs = []
        for p in root.iter("{http://schemas.openxmlformats.org/wordprocessingml/2006/main}p"):
            p_texts = [t.text for t in p.iter("{http://schemas.openxmlformats.org/wordprocessingml/2006/main}t") if t.text]
            paragraphs.append("".join(p_texts))

        full_text = "\n".join(paragraphs)
        pages = [{"page_number": 1, "text": full_text}]
        return {"text": full_text, "pages": pages}
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Failed to parse DOCX file: {e}",
        ) from e

def _extract_txt(file_bytes: bytes) -> dict[str, Any]:
    text = ""
    for enc in ["utf-8", "utf-16", "cp1252", "latin-1"]:
        try:
            text = file_bytes.decode(enc)
            break
        except UnicodeDecodeError:
            continue
    
    if not text and file_bytes:
        text = file_bytes.decode("latin-1", errors="replace")

    pages = [{"page_number": 1, "text": text}]
    return {"text": text, "pages": pages}

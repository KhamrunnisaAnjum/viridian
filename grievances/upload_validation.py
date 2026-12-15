"""Validation helpers for citizen supplied grievance files."""
from pathlib import Path

from django.conf import settings
from rest_framework.exceptions import ValidationError


SIGNATURES = {
    ".jpg": ("image/jpeg", lambda data: data.startswith(b"\xff\xd8\xff")),
    ".jpeg": ("image/jpeg", lambda data: data.startswith(b"\xff\xd8\xff")),
    ".png": ("image/png", lambda data: data.startswith(b"\x89PNG\r\n\x1a\n")),
    ".webp": ("image/webp", lambda data: len(data) >= 12 and data[:4] == b"RIFF" and data[8:12] == b"WEBP"),
    ".pdf": ("application/pdf", lambda data: data.startswith(b"%PDF-")),
}


def validate_grievance_file(upload):
    """Return a trusted MIME type after checking extension, size and file bytes."""
    maximum = getattr(settings, "GRIEVANCE_MAX_UPLOAD_BYTES", 10 * 1024 * 1024)
    if not upload or upload.size == 0:
        raise ValidationError({"file": "The uploaded file is empty."})
    if upload.size > maximum:
        raise ValidationError({"file": f"File must be no larger than {maximum // (1024 * 1024)} MiB."})
    suffix = Path(upload.name).suffix.lower()
    signature = SIGNATURES.get(suffix)
    if signature is None:
        raise ValidationError({"file": "Allowed file types are JPEG, PNG, WebP and PDF."})
    head = upload.read(16)
    upload.seek(0)
    content_type, matches = signature
    if not matches(head):
        raise ValidationError({"file": "The file contents do not match an allowed file type."})
    return content_type

import re
import uuid
from pathlib import Path

from django.conf import settings
from django.db import models
from django.db.models import Q
from django.db.models.functions import Lower
from django.utils import timezone


def generate_reference_number():
    """Return a readable reference with a UUID suffix protected by a unique key."""
    return f"CIV-{timezone.now():%Y%m%d}-{uuid.uuid4().hex.upper()}"


def attachment_upload_path(instance, filename):
    """Store uploads under a grievance folder with a non-guessable file name."""
    suffix = Path(filename).suffix.lower()
    if not re.fullmatch(r"\.[a-z0-9]{1,10}", suffix):
        suffix = ""
    reference = instance.grievance.reference_number
    return f"grievances/{reference}/{uuid.uuid4().hex}{suffix}"


class GrievanceStatus(models.TextChoices):
    SUBMITTED = "SUBMITTED", "Submitted"
    ACKNOWLEDGED = "ACKNOWLEDGED", "Acknowledged"
    IN_PROGRESS = "IN_PROGRESS", "In progress"
    RESOLVED = "RESOLVED", "Resolved"
    REJECTED = "REJECTED", "Rejected"


class Category(models.Model):
    name = models.CharField(max_length=100)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["name"]
        constraints = [
            models.UniqueConstraint(
                Lower("name"),
                name="category_name_case_insensitive_uniq",
            ),
        ]
        indexes = [
            models.Index(fields=["is_active", "name"], name="category_active_name_idx"),
        ]

    def __str__(self):
        return self.name


class Grievance(models.Model):
    Status = GrievanceStatus

    reference_number = models.CharField(
        max_length=45,
        unique=True,
        default=generate_reference_number,
        editable=False,
    )
    citizen = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="grievances",
    )
    title = models.CharField(max_length=200)
    description = models.TextField()
    category = models.ForeignKey(
        Category,
        on_delete=models.PROTECT,
        related_name="grievances",
    )
    location = models.CharField(max_length=255)
    latitude = models.DecimalField(
        max_digits=9,
        decimal_places=6,
        null=True,
        blank=True,
    )
    longitude = models.DecimalField(
        max_digits=9,
        decimal_places=6,
        null=True,
        blank=True,
    )
    status = models.CharField(
        max_length=12,
        choices=Status.choices,
        default=Status.SUBMITTED,
        db_index=True,
    )
    assigned_officer = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="assigned_grievances",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    department = models.ForeignKey(
    "administration.Department",
    on_delete=models.SET_NULL,
    null=True,
    blank=True,
    related_name="grievances"
)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(
                fields=["citizen", "-created_at"],
                name="grv_citizen_created_idx",
            ),
        ]
        constraints = [
            models.CheckConstraint(
                condition=Q(status__in=GrievanceStatus.values),
                name="grv_status_valid",
            ),
            models.CheckConstraint(
                condition=(
                    Q(latitude__isnull=True, longitude__isnull=True)
                    | (
                        Q(latitude__isnull=False, longitude__isnull=False)
                        & Q(latitude__gte=-90, latitude__lte=90)
                        & Q(longitude__gte=-180, longitude__lte=180)
                    )
                ),
                name="grv_coords_valid",
            ),
        ]

    def __str__(self):
        return self.reference_number

class Attachment(models.Model):
    grievance = models.ForeignKey(
        Grievance,
        on_delete=models.CASCADE,
        related_name="attachments",
    )
    file = models.FileField(upload_to=attachment_upload_path)
    content_type = models.CharField(max_length=127)
    original_filename = models.CharField(max_length=255, blank=True)
    size_bytes = models.PositiveBigIntegerField(default=0)
    uploaded_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="uploaded_grievance_attachments",
    )
    uploaded_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["uploaded_at"]
        indexes = [
            models.Index(
                fields=["grievance", "uploaded_at"],
                name="attachment_grv_uploaded_idx",
            ),
        ]

    def __str__(self):
        return self.original_filename or self.file.name

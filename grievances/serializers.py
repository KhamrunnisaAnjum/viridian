from rest_framework import serializers

from .models import Attachment, Category, Grievance
from .upload_validation import validate_grievance_file


class CategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = Category
        fields = ("id", "name")
        read_only_fields = fields


class AttachmentSerializer(serializers.ModelSerializer):
    download_url = serializers.SerializerMethodField()

    class Meta:
        model = Attachment
        fields = ("id", "original_filename", "content_type", "size_bytes", "uploaded_at", "download_url")
        read_only_fields = fields

    def get_download_url(self, obj):
        request = self.context.get("request")
        if request is None:
            return None
        from django.urls import reverse
        path = reverse("citizen-grievance-attachment-download", kwargs={"pk": obj.grievance_id, "attachment_id": obj.pk})
        return request.build_absolute_uri(path)


class GrievanceSerializer(serializers.ModelSerializer):
    history = serializers.SerializerMethodField()
    resolution = serializers.SerializerMethodField()
    department = serializers.CharField(source="department.name", read_only=True, default=None)

    def get_history(self, obj):
        return [{"status": entry.new_status, "at": entry.created_at, "note": entry.remarks}
                for entry in reversed(list(obj.history.all()))]

    def get_resolution(self, obj):
        if obj.status == Grievance.Status.RESOLVED:
            latest = next(iter(obj.history.all()), None)
            return latest.resolution_notes if latest else None
        return None

    category = CategorySerializer(read_only=True)
    category_id = serializers.PrimaryKeyRelatedField(
        source="category", queryset=Category.objects.filter(is_active=True), write_only=True, required=False
    )
    attachments = AttachmentSerializer(many=True, read_only=True)

    class Meta:
        model = Grievance
        fields = (
            "id", "reference_number", "title", "description", "category", "category_id",
            "location", "latitude", "longitude", "status", "created_at", "updated_at", "attachments", "history", "resolution", "department",
        )
        read_only_fields = ("id", "reference_number", "category", "status", "created_at", "updated_at", "attachments")

    def validate(self, attrs):
        request = self.context.get("request")
        if self.instance is None:
            required = ("title", "description", "category", "location")
            missing = [key for key in required if key not in attrs]
            if missing:
                raise serializers.ValidationError({key: "This field is required." for key in missing})
        if request and request.method in ("PUT", "PATCH"):
            forbidden = {"citizen", "citizen_id", "status", "reference_number", "assigned_officer", "assigned_officer_id"}
            supplied = forbidden.intersection(request.data.keys())
            if supplied:
                raise serializers.ValidationError({key: "This field cannot be changed through the citizen API." for key in supplied})
        latitude = attrs.get("latitude", getattr(self.instance, "latitude", None))
        longitude = attrs.get("longitude", getattr(self.instance, "longitude", None))
        if (latitude is None) != (longitude is None):
            raise serializers.ValidationError({"latitude": "Latitude and longitude must be provided together."})
        if latitude is not None and not (-90 <= latitude <= 90):
            raise serializers.ValidationError({"latitude": "Latitude must be between -90 and 90."})
        if longitude is not None and not (-180 <= longitude <= 180):
            raise serializers.ValidationError({"longitude": "Longitude must be between -180 and 180."})
        return attrs


class AttachmentUploadSerializer(serializers.Serializer):
    file = serializers.FileField()

    def validate_file(self, upload):
        self._trusted_content_type = validate_grievance_file(upload)
        return upload

    def create_attachment(self, grievance, user):
        upload = self.validated_data["file"]
        attachment = Attachment(
            grievance=grievance,
            content_type=self._trusted_content_type,
            original_filename=upload.name[:255],
            size_bytes=upload.size,
            uploaded_by=user,
        )
        attachment.file = upload
        try:
            attachment.save()
        except Exception:
            if attachment.file and attachment.file.name:
                attachment.file.storage.delete(attachment.file.name)
            raise
        return attachment

from django.conf import settings
from django.db import transaction
from django.http import FileResponse
from django.shortcuts import get_object_or_404
from rest_framework import generics, status, viewsets
from rest_framework.exceptions import APIException
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.permissions import IsCitizen
from .file_services import delete_attachment, delete_grievance
from .models import Attachment, Category, Grievance, GrievanceStatus
from .pagination import CitizenGrievancePagination
from .serializers import AttachmentSerializer, AttachmentUploadSerializer, CategorySerializer, GrievanceSerializer


class Conflict(APIException):
    status_code = status.HTTP_409_CONFLICT
    default_detail = "This grievance can no longer be changed."
    default_code = "grievance_locked"


class ActiveCategoryListView(generics.ListAPIView):
    permission_classes = (IsAuthenticated,)
    serializer_class = CategorySerializer
    queryset = Category.objects.filter(is_active=True).order_by("name")


class CitizenGrievanceViewSet(viewsets.ModelViewSet):
    permission_classes = (IsAuthenticated, IsCitizen)
    serializer_class = GrievanceSerializer
    pagination_class = CitizenGrievancePagination
    http_method_names = ("get", "post", "put", "patch", "delete", "head", "options")

    def get_queryset(self):
        return Grievance.objects.filter(citizen=self.request.user).select_related("category").prefetch_related("attachments")

    def perform_create(self, serializer):
        serializer.save(citizen=self.request.user, status=GrievanceStatus.SUBMITTED)

    def _ensure_editable(self, grievance):
        if grievance.status != GrievanceStatus.SUBMITTED:
            raise Conflict("Only grievances with SUBMITTED status can be changed.")

    def update(self, request, *args, **kwargs):
        self._ensure_editable(self.get_object())
        return super().update(request, *args, **kwargs)

    def partial_update(self, request, *args, **kwargs):
        self._ensure_editable(self.get_object())
        return super().partial_update(request, *args, **kwargs)

    def destroy(self, request, *args, **kwargs):
        grievance = self.get_object()
        self._ensure_editable(grievance)
        with transaction.atomic():
            delete_grievance(grievance)
        return Response(status=status.HTTP_204_NO_CONTENT)


class CitizenAttachmentUploadView(APIView):
    permission_classes = (IsAuthenticated, IsCitizen)
    parser_classes = (MultiPartParser, FormParser)

    def post(self, request, pk):
        grievance = get_object_or_404(Grievance, pk=pk, citizen=request.user)
        if grievance.status != GrievanceStatus.SUBMITTED:
            raise Conflict("Attachments can only be added while status is SUBMITTED.")
        maximum_count = getattr(settings, "GRIEVANCE_MAX_ATTACHMENTS", 5)
        if grievance.attachments.count() >= maximum_count:
            raise Conflict(f"A grievance can have at most {maximum_count} attachments.")
        serializer = AttachmentUploadSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        with transaction.atomic():
            attachment = serializer.create_attachment(grievance, request.user)
        return Response(AttachmentSerializer(attachment, context={"request": request}).data, status=status.HTTP_201_CREATED)


class CitizenAttachmentDetailView(APIView):
    permission_classes = (IsAuthenticated, IsCitizen)

    def get_owned(self, request, pk, attachment_id):
        grievance = get_object_or_404(Grievance, pk=pk, citizen=request.user)
        return get_object_or_404(Attachment, pk=attachment_id, grievance=grievance)

    def delete(self, request, pk, attachment_id):
        attachment = self.get_owned(request, pk, attachment_id)
        if attachment.grievance.status != GrievanceStatus.SUBMITTED:
            raise Conflict("Attachments can only be removed while status is SUBMITTED.")
        with transaction.atomic():
            delete_attachment(attachment)
        return Response(status=status.HTTP_204_NO_CONTENT)

    def get(self, request, pk, attachment_id):
        attachment = self.get_owned(request, pk, attachment_id)
        response = FileResponse(attachment.file.open("rb"), as_attachment=True, filename=attachment.original_filename or "attachment")
        response["X-Content-Type-Options"] = "nosniff"
        response["Cache-Control"] = "private, no-store"
        return response

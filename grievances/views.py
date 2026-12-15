from django.db.models import Q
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

from accounts.permissions import IsCitizen, IsOfficer, IsAdmin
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
        qs = Grievance.objects.filter(citizen=self.request.user).select_related(
            "category", "department"
        ).prefetch_related("attachments", "history")
        if self.request.method in ("PUT", "PATCH", "DELETE"):
            return qs.select_for_update(of=("self",))
        if self.action == "list":
            params = self.request.query_params
            query = params.get("search", "").strip()
            if query:
                qs = qs.filter(Q(reference_number__icontains=query) | Q(title__icontains=query))
            if params.get("category"):
                qs = qs.filter(category__name=params["category"])
            if params.get("status"):
                qs = qs.filter(status=params["status"])
            if params.get("ordering") == "created_at":
                return qs.order_by("created_at", "pk")
        return qs.order_by("-created_at", "-pk")

    def perform_create(self, serializer):
        serializer.save(citizen=self.request.user, status=GrievanceStatus.SUBMITTED)

    def _ensure_editable(self, grievance):
        if grievance.status != GrievanceStatus.SUBMITTED:
            raise Conflict("Only grievances with SUBMITTED status can be changed.")

    @transaction.atomic
    def update(self, request, *args, **kwargs):
        self._ensure_editable(self.get_object())
        return super().update(request, *args, **kwargs)

    def partial_update(self, request, *args, **kwargs):
        self._ensure_editable(self.get_object())
        return super().partial_update(request, *args, **kwargs)

    @transaction.atomic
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

    def get_permissions(self):
        if self.request.method == "GET":
            return [(IsCitizen | IsAdmin | IsOfficer)()]
        return super().get_permissions()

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
        from accounts.models import User
        cases = Grievance.objects.all()
        if request.user.role == User.Role.OFFICER:
            cases = cases.filter(assigned_officer=request.user)
        elif request.user.role != User.Role.ADMIN:
            cases = cases.filter(citizen=request.user)
        attachment = get_object_or_404(Attachment, pk=attachment_id, grievance=get_object_or_404(cases, pk=pk))
        response = FileResponse(attachment.file.open("rb"), as_attachment=True, filename=attachment.original_filename or "attachment")
        response["X-Content-Type-Options"] = "nosniff"
        response["Cache-Control"] = "private, no-store"
        return response

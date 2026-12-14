from django.urls import include, path
from rest_framework.routers import SimpleRouter

from .views import ActiveCategoryListView, CitizenAttachmentDetailView, CitizenAttachmentUploadView, CitizenGrievanceViewSet

router = SimpleRouter()
router.register("", CitizenGrievanceViewSet, basename="citizen-grievance")

urlpatterns = [
    path("categories/", ActiveCategoryListView.as_view(), name="active-categories"),
    path("<int:pk>/attachments/", CitizenAttachmentUploadView.as_view(), name="citizen-grievance-attachments"),
    path("<int:pk>/attachments/<int:attachment_id>/file/", CitizenAttachmentDetailView.as_view(), name="citizen-grievance-attachment-download"),
    path("<int:pk>/attachments/<int:attachment_id>/", CitizenAttachmentDetailView.as_view(), name="citizen-grievance-attachment-detail"),
    path("", include(router.urls)),
]

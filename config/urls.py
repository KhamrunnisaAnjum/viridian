from django.contrib import admin
from django.urls import include, path

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/v1/accounts/", include("accounts.urls")),
    path("api/v1/grievances/", include("grievances.urls")),
    path("api/v1/administration/", include("administration.urls")),
    path("api/v1/notifications/", include("administration.notification_urls")),
]
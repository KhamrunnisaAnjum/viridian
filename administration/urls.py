from django.urls import path, include
from rest_framework.routers import DefaultRouter

from .views import (
    DepartmentViewSet,
    AdminGrievanceViewSet,
    dashboard_stats,
    dashboard_overview,
)

router = DefaultRouter()

router.register('departments', DepartmentViewSet)
router.register('grievances', AdminGrievanceViewSet, basename='admin-grievances')

urlpatterns = [
    path('', include(router.urls)),
    path('dashboard/stats/', dashboard_stats, name='dashboard-stats'),
    path('dashboard/', dashboard_overview, name='dashboard-overview'),
]

urlpatterns = [
    path('', include(router.urls)),
    path('dashboard/stats/', dashboard_stats, name='dashboard-stats'),
    path('dashboard/', dashboard_overview, name='dashboard-overview'),
]
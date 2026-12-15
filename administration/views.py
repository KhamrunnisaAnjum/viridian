from datetime import timedelta

from django.db import transaction
from django.db.models import Count
from django.db.models.functions import TruncDate
from django.utils import timezone
from rest_framework import viewsets
from rest_framework.decorators import action, api_view, permission_classes
from rest_framework.exceptions import ValidationError
from rest_framework.filters import SearchFilter, OrderingFilter
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from accounts.models import User
from accounts.permissions import IsAdmin, IsOfficer
from grievances.models import Grievance
from grievances.pagination import CitizenGrievancePagination
from .models import Department, GrievanceHistory, Notification
from .serializers import (
    AdminGrievanceSerializer, DepartmentSerializer, GrievanceHistorySerializer,
    NotificationSerializer, AssignmentSerializer, StatusSerializer,
)


class DepartmentViewSet(viewsets.ModelViewSet):
    queryset = Department.objects.all().order_by('name')
    serializer_class = DepartmentSerializer
    permission_classes = [IsAdmin]
    filter_backends = [SearchFilter]
    search_fields = ['name', 'description']

    def get_queryset(self):
        queryset = super().get_queryset()
        active = self.request.query_params.get('is_active')
        return queryset if active is None else queryset.filter(is_active=active.lower() == 'true')

    def perform_destroy(self, instance):
        instance.is_active = False
        instance.save(update_fields=['is_active'])


class AdminGrievanceViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = AdminGrievanceSerializer
    permission_classes = [IsAdmin | IsOfficer]
    pagination_class = CitizenGrievancePagination
    queryset = Grievance.objects.select_related(
        'citizen', 'category', 'department', 'assigned_officer'
    ).prefetch_related('attachments', 'history__updated_by')
    filter_backends = [SearchFilter, OrderingFilter]
    search_fields = ['reference_number', 'title', 'description', 'location',
                     'department__name', 'assigned_officer__first_name', 'assigned_officer__last_name']
    ordering_fields = ['created_at', 'updated_at', 'status']
    ordering = ['-created_at', '-pk']

    def get_queryset(self):
        qs = super().get_queryset()
        if self.request.user.role == User.Role.OFFICER:
            qs = qs.filter(assigned_officer=self.request.user)
        if self.request.method == 'PATCH':
            return qs.select_for_update(of=('self',))
        params = self.request.query_params
        for key in ('category', 'department', 'assigned_officer'):
            if params.get(key):
                if not params[key].isdecimal():
                    raise ValidationError({key: 'Expected a numeric ID.'})
                qs = qs.filter(**{key: params[key]})
        if params.get('area'):
            qs = qs.filter(location__icontains=params['area'])
        finished = (Grievance.Status.RESOLVED, Grievance.Status.REJECTED)
        if params.get('group') == 'Finished':
            qs = qs.filter(status__in=finished)
        elif params.get('group') == 'Active':
            qs = qs.exclude(status__in=finished)
        if params.get('status'):
            qs = qs.filter(status=params['status'].upper())
        return qs

    def record(self, case, previous, remarks, resolution=''):
        case.save()
        GrievanceHistory.objects.create(
            grievance=case, previous_status=previous, new_status=case.status,
            remarks=remarks, resolution_notes=resolution, updated_by=self.request.user,
        )
        Notification.objects.create(
            recipient=case.citizen, grievance=case,
            message=f'{case.reference_number} · {case.get_status_display()} · {remarks}',
        )
        case._prefetched_objects_cache = {}

    @action(detail=True, methods=['patch'], permission_classes=[IsAdmin])
    @transaction.atomic
    def assign(self, request, pk=None):
        case = self.get_object()
        serializer = AssignmentSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        if case.status in (Grievance.Status.RESOLVED, Grievance.Status.REJECTED):
            raise ValidationError('Cannot assign a finished grievance.')
        previous, old = case.status, case.assigned_officer_id
        for key, value in serializer.validated_data.items():
            setattr(case, key, value)
        if case.status == Grievance.Status.SUBMITTED and (case.department_id or case.assigned_officer_id):
            case.status = Grievance.Status.ACKNOWLEDGED
        detail = case.department.name if case.department else 'No department'
        self.record(case, previous, detail + (' · Officer assigned' if case.assigned_officer_id else ' · Unassigned'))
        if case.assigned_officer_id and case.assigned_officer_id != old:
            Notification.objects.create(
                recipient=case.assigned_officer, grievance=case,
                message=f'Assigned to you · {case.reference_number}',
            )
        return Response({'message': 'Assignment updated.', 'grievance': self.get_serializer(case).data})

    @action(detail=True, methods=['patch'])
    @transaction.atomic
    def update_status(self, request, pk=None):
        case = self.get_object()
        serializer = StatusSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        previous, new = case.status, data['status']
        if previous == new:
            raise ValidationError('Grievance already has this status.')
        if request.user.role == User.Role.OFFICER and (
            previous in (Grievance.Status.RESOLVED, Grievance.Status.REJECTED)
            or new not in (Grievance.Status.IN_PROGRESS, Grievance.Status.RESOLVED)
        ):
            raise ValidationError('Officers may progress or resolve active assignments only.')
        case.status = new
        remarks = data.get('remarks', '')
        self.record(case, previous, remarks, data.get('resolution_notes', ''))
        return Response({'message': 'Status updated.', 'previous_status': previous,
                         'new_status': new, 'remarks': remarks, 'grievance': self.get_serializer(case).data})

    @action(detail=True, methods=['get'])
    def history(self, request, pk=None):
        return Response(GrievanceHistorySerializer(self.get_object().history.all(), many=True).data)


@api_view(['GET'])
@permission_classes([IsAdmin])
def dashboard_stats(request):

    total = Grievance.objects.count()

    status_counts = {
        status: Grievance.objects.filter(status=status).count()
        for status, label in Grievance.Status.choices
    }

    department_stats = list(
        Department.objects.annotate(
            grievance_count=Count('grievances')
        ).values(
            'id',
            'name',
            'grievance_count'
        ).order_by('-grievance_count')
    )

    seven_days_ago = timezone.now() - timedelta(days=7)

    daily_stats = list(
        Grievance.objects.filter(
            created_at__gte=seven_days_ago
        ).annotate(
            date=TruncDate('created_at')
        ).values('date').annotate(
            count=Count('id')
        ).order_by('date')
    )

    return Response({
        'total_grievances': total,
        'status_breakdown': status_counts,
        'department_breakdown': department_stats,
        'last_seven_days': daily_stats,
        'total_departments': Department.objects.count(),
        'active_departments': Department.objects.filter(
            is_active=True
        ).count(),
    })


@api_view(['GET'])
@permission_classes([IsAdmin])
def dashboard_overview(request):
    return Response({
        'message': 'Admin Dashboard API is running.',
        'officers': [
            {'id': u.pk, 'name': u.get_full_name() or u.username}
            for u in User.objects.filter(role=User.Role.OFFICER, is_active=True).order_by('username')
        ],
        'modules': [
            'Department Management',
            'Grievance Management',
            'Officer Assignment',
            'Status Tracking',
            'Administrative Remarks',
            'Citizen Notifications',
            'Reports and Analytics'
        ]
    })

class NotificationViewSet(viewsets.ReadOnlyModelViewSet):

    serializer_class = NotificationSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return Notification.objects.filter(
            recipient=self.request.user
        ).select_related('grievance')

    @action(detail=True, methods=['patch'])
    def mark_read(self, request, pk=None):
        notification = self.get_object()

        notification.is_read = True
        notification.save(update_fields=['is_read'])

        return Response({
            'message': 'Notification marked as read.',
            'notification': NotificationSerializer(notification).data
        })

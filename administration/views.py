from rest_framework import viewsets
from rest_framework.decorators import api_view
from rest_framework.response import Response
from rest_framework.filters import SearchFilter

from .serializers import DepartmentSerializer
from accounts.permissions import IsAdmin
from rest_framework.decorators import api_view, permission_classes

from rest_framework import viewsets
from rest_framework.filters import SearchFilter, OrderingFilter

from accounts.permissions import IsAdmin
from grievances.models import Grievance
from .serializers import AdminGrievanceSerializer

from rest_framework.decorators import action
from rest_framework import status
from rest_framework.response import Response
from accounts.models import User

from .models import Department, GrievanceHistory, Notification

from rest_framework.permissions import IsAuthenticated
from .serializers import NotificationSerializer

from .serializers import (
    AdminGrievanceSerializer,
    GrievanceHistorySerializer,
)

from django.db.models import Count
from django.db.models.functions import TruncDate
from django.utils import timezone
from datetime import timedelta

from accounts.models import User
from grievances.models import Grievance
from .models import Department, GrievanceHistory, Notification


class DepartmentViewSet(viewsets.ModelViewSet):
    queryset = Department.objects.all().order_by('name')
    serializer_class = DepartmentSerializer
    permission_classes = [IsAdmin]
    queryset = Department.objects.all().order_by('name')
    serializer_class = DepartmentSerializer
    filter_backends = [SearchFilter]
    search_fields = ['name', 'description']

    def get_queryset(self):
        queryset = Department.objects.all().order_by('name')

        is_active = self.request.query_params.get('is_active')

        if is_active is not None:
            queryset = queryset.filter(
                is_active=is_active.lower() == 'true'
            )

        return queryset

    @action(detail=True, methods=['patch'])
    def assign(self, request, pk=None):
        grievance = self.get_object()

        department_id = request.data.get('department')
        officer_id = request.data.get('assigned_officer')

        if department_id is not None:
            try:
                department = Department.objects.get(
                    id=department_id,
                    is_active=True
                )
                grievance.department = department
            except Department.DoesNotExist:
                return Response(
                    {'error': 'Invalid or inactive department.'},
                    status=status.HTTP_400_BAD_REQUEST
                )

        if officer_id is not None:
            try:
                officer = User.objects.get(
                    id=officer_id,
                    role=User.Role.OFFICER,
                    is_active=True
                )
                grievance.assigned_officer = officer
            except User.DoesNotExist:
                return Response(
                    {'error': 'Invalid or inactive officer.'},
                    status=status.HTTP_400_BAD_REQUEST
                )

        grievance.save()

        return Response({
            'message': 'Grievance assignment updated successfully.',
            'grievance': AdminGrievanceSerializer(grievance).data
        })

    def perform_destroy(self, instance):
        instance.is_active = False
        instance.save()

class AdminGrievanceViewSet(viewsets.ReadOnlyModelViewSet):

    serializer_class = AdminGrievanceSerializer
    permission_classes = [IsAdmin]

    queryset = Grievance.objects.select_related(
        'citizen',
        'category',
        'department',
        'assigned_officer'
    ).all().order_by('-created_at')

    filter_backends = [SearchFilter, OrderingFilter]

    search_fields = [
        'reference_number',
        'title',
        'description',
        'location',
    ]

    ordering_fields = ['created_at', 'updated_at', 'status']
    ordering = ['-created_at']

    def get_queryset(self):
        queryset = super().get_queryset()

        status = self.request.query_params.get('status')
        category = self.request.query_params.get('category')
        department = self.request.query_params.get('department')
        officer = self.request.query_params.get('assigned_officer')

        if status:
            queryset = queryset.filter(status=status.upper())

        if category:
            queryset = queryset.filter(category_id=category)

        if department:
            queryset = queryset.filter(department_id=department)

        if officer:
            queryset = queryset.filter(assigned_officer_id=officer)

        return queryset

    @action(detail=True, methods=['patch'])

    @action(detail=True, methods=['patch'])
    def assign(self, request, pk=None):
        grievance = self.get_object()

        department_id = request.data.get('department')
        officer_id = request.data.get('assigned_officer')

        if department_id is None and officer_id is None:
            return Response(
                {'error': 'Provide a department or officer to assign.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        if department_id is not None:
            if department_id == '':
                grievance.department = None
            else:
                department = Department.objects.filter(
                    pk=department_id,
                    is_active=True
                ).first()

                if department is None:
                    return Response(
                        {'error': 'Invalid or inactive department.'},
                        status=status.HTTP_400_BAD_REQUEST
                    )

                grievance.department = department

        if officer_id is not None:
            if officer_id == '':
                grievance.assigned_officer = None
            else:
                officer = User.objects.filter(
                    pk=officer_id,
                    role=User.Role.OFFICER,
                    is_active=True
                ).first()

                if officer is None:
                    return Response(
                        {'error': 'Invalid or inactive officer.'},
                        status=status.HTTP_400_BAD_REQUEST
                    )

                grievance.assigned_officer = officer

        grievance.save()

        return Response({
            'message': 'Grievance assigned successfully.',
            'grievance': AdminGrievanceSerializer(grievance).data
        })
@action(detail=True, methods=['patch'])
def update_status(self, request, pk=None):
    grievance = self.get_object()
    resolution_notes = request.data.get('resolution_notes', '')

    new_status = request.data.get('status')
    remarks = request.data.get('remarks', '')

    valid_statuses = [
        choice[0] for choice in Grievance.Status.choices
    ]

    if new_status not in valid_statuses:
        return Response(
            {'error': 'Invalid grievance status.'},
            status=status.HTTP_400_BAD_REQUEST
        )

    previous_status = grievance.status

    if new_status == previous_status:
        return Response(
            {'error': 'Grievance already has this status.'},
            status=status.HTTP_400_BAD_REQUEST
        )

    grievance.status = new_status
    grievance.save()

    GrievanceHistory.objects.create(
    grievance=grievance,
    previous_status=previous_status,
    new_status=new_status,
    remarks=remarks,
    resolution_notes=resolution_notes,
    updated_by=request.user,
    )

    Notification.objects.create(
        recipient=grievance.citizen,
        grievance=grievance,
        message=(
            f'Your grievance {grievance.reference_number} '
            f'status has changed from {previous_status} '
            f'to {new_status}.'
        )
    )

    return Response({
        'message': 'Grievance status updated successfully.',
        'previous_status': previous_status,
        'new_status': new_status,
        'remarks': remarks,
        'grievance': AdminGrievanceSerializer(grievance).data
    })

    @action(detail=True, methods=['get'])
    def history(self, request, pk=None):
        grievance = self.get_object()

        history = grievance.history.all()

        serializer = GrievanceHistorySerializer(
            history,
            many=True
        )

        return Response(serializer.data)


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

from accounts.models import User
from grievances.serializers import AttachmentSerializer
from rest_framework import serializers
from .models import Department
from .models import GrievanceHistory
from .models import Notification


class DepartmentSerializer(serializers.ModelSerializer):

    def validate_name(self, value):
        value = value.strip()

        if not value:
            raise serializers.ValidationError(
                "Department name cannot be empty."
            )

        queryset = Department.objects.filter(name__iexact=value)

        if self.instance:
            queryset = queryset.exclude(pk=self.instance.pk)

        if queryset.exists():
            raise serializers.ValidationError(
                "This department already exists."
            )

        return value

    class Meta:
        model = Department
        fields = ['id', 'name', 'description', 'is_active', 'created_at']
        read_only_fields = ['id', 'created_at']

from grievances.models import Grievance


class AdminGrievanceSerializer(serializers.ModelSerializer):
    activity = serializers.SerializerMethodField()

    def get_activity(self, obj):
        request = self.context.get('request')
        if request and request.query_params.get("include_history") == "1":
            return GrievanceHistorySerializer(obj.history.all(), many=True).data
        return None

    attachments = AttachmentSerializer(many=True, read_only=True)


    citizen_name = serializers.CharField(
        source='citizen.get_full_name',
        read_only=True
    )

    category_name = serializers.CharField(
        source='category.name',
        read_only=True
    )

    department_name = serializers.CharField(
        source='department.name',
        read_only=True
    )

    officer_name = serializers.CharField(
        source='assigned_officer.get_full_name',
        read_only=True
    )

    class Meta:
        model = Grievance
        fields = [
            'id',
            'reference_number',
            'attachments', 'activity',
            'citizen',
            'citizen_name',
            'title',
            'description',
            'category',
            'category_name',
            'location',
            'latitude',
            'longitude',
            'status',
            'department',
            'department_name',
            'assigned_officer',
            'officer_name',
            'created_at',
            'updated_at',
        ]

        read_only_fields = [
            'id',
            'reference_number',
            'citizen',
            'created_at',
            'updated_at',
        ]

class GrievanceHistorySerializer(serializers.ModelSerializer):

    updated_by_name = serializers.CharField(
        source='updated_by.get_full_name',
        read_only=True
    )

    class Meta:
        model = GrievanceHistory
        fields = [
            'id',
            'previous_status',
            'new_status',
            'remarks',
            'resolution_notes',
            'updated_by',
            'updated_by_name',
            'created_at',
        ]

class NotificationSerializer(serializers.ModelSerializer):

    class Meta:
        model = Notification
        fields = [
            'id',
            'grievance',
            'message',
            'is_read',
            'created_at',
        ]
        read_only_fields = [
            'id',
            'grievance',
            'message',
            'created_at',
        ]

class AssignmentSerializer(serializers.Serializer):
    department = serializers.PrimaryKeyRelatedField(
        required=False, allow_null=True, queryset=Department.objects.filter(is_active=True)
    )
    assigned_officer = serializers.PrimaryKeyRelatedField(
        required=False, allow_null=True, queryset=User.objects.filter(role=User.Role.OFFICER, is_active=True)
    )

    def validate(self, data):
        if not data:
            raise serializers.ValidationError('Provide a department or officer.')
        return data


class StatusSerializer(serializers.Serializer):
    status = serializers.ChoiceField(choices=Grievance.Status.choices)
    remarks = serializers.CharField(required=False, allow_blank=True)
    resolution_notes = serializers.CharField(required=False, allow_blank=True)

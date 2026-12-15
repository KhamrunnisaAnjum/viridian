from rest_framework.permissions import BasePermission

from .models import User


class _RolePermission(BasePermission):
    role = None

    def has_permission(self, request, view):
        user = request.user
        return bool(
            user
            and user.is_authenticated
            and user.role == self.role
        )


class IsCitizen(_RolePermission):
    role = User.Role.CITIZEN


class IsAdmin(_RolePermission):
    role = User.Role.ADMIN


class IsOfficer(_RolePermission):
    role = User.Role.OFFICER

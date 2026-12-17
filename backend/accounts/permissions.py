from rest_framework.permissions import SAFE_METHODS, BasePermission

from .models import Role


class IsAdmin(BasePermission):
    def has_permission(self, request, view):
        return request.user.is_authenticated and request.user.role == Role.ADMIN


class ManagerWriteElseRead(BasePermission):

    def has_permission(self, request, view):

        if not request.user.is_authenticated:
            return False
        if request.method in SAFE_METHODS:
            return True

        return request.user.role in (Role.ADMIN, Role.MANAGER)

    def has_object_permission(self, request, view, obj):
        return obj.company_id == request.user.company_id

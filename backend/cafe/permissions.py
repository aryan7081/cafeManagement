from rest_framework.permissions import BasePermission


class IsStaffUser(BasePermission):
    """Django admin–equivalent access for dashboard APIs (staff or superuser)."""

    message = "Staff privileges required."

    def has_permission(self, request, view):
        u = request.user
        return bool(
            u
            and u.is_authenticated
            and (getattr(u, "is_staff", False) or getattr(u, "is_superuser", False))
        )

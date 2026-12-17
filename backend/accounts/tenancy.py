from .models import AuditLog


class TenantMixin:
    def get_queryset(self):
        return super().get_queryset().filter(company=self.request.user.company)

    def perform_create(self, serializer):
        serializer.save(company=self.request.user.company)


def audit(user, action, detail=""):
    AuditLog.objects.create(company=user.company, user=user,
                            action=action, detail=detail)

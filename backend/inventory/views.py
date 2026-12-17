from django.db.models import DecimalField, F, ProtectedError, Sum, Value
from django.db.models.functions import Coalesce
from rest_framework import viewsets
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import BasePermission
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.permissions import ManagerWriteElseRead
from accounts.tenancy import TenantMixin

from .models import Movement, Product, StockLevel, Supplier, Warehouse
from .serializers import (
    MovementSerializer,
    ProductSerializer,
    SupplierSerializer,
    WarehouseSerializer,
)


class CrudViewSet(TenantMixin, viewsets.ModelViewSet):
    permission_classes = [ManagerWriteElseRead]

    def perform_destroy(self, instance):
        try:
            instance.delete()
        except ProtectedError:
            raise ValidationError(
                "It has stock history and cannot be deleted.")


class ProductViewSet(CrudViewSet):
    queryset = Product.objects.order_by("id")
    serializer_class = ProductSerializer
    search_fields = ["name", "sku", "barcode"]
    filterset_fields = ["category", "is_active"]
    ordering_fields = ["name", "sku"]


class WarehouseViewSet(CrudViewSet):
    queryset = Warehouse.objects.order_by("id")
    serializer_class = WarehouseSerializer
    search_fields = ["name"]


class SupplierViewSet(CrudViewSet):
    queryset = Supplier.objects.order_by("id")
    serializer_class = SupplierSerializer
    search_fields = ["name"]


class MovementViewSet(TenantMixin, viewsets.ModelViewSet):
    queryset = Movement.objects.order_by("-id")
    serializer_class = MovementSerializer
    http_method_names = ["get", "post"]  # ledger can't be edited or deleted
    filterset_fields = {"type": ["exact"], "created_at": ["gte", "lte"]}


class IsManager(BasePermission):
    def has_permission(self, request, view):
        return (request.user.is_authenticated
                and request.user.role in ("ADMIN", "MANAGER"))


def product_totals(company):
    return Product.objects.filter(company=company).annotate(total=Coalesce(
        Sum("stocklevel__quantity"), Value(0), output_field=DecimalField()))


class StockSummary(APIView):
    permission_classes = [IsManager]

    def get(self, request):
        return Response(list(StockLevel.objects.filter(
            company=request.user.company).values(
            "warehouse__name", "product__sku", "quantity")))


class LowStock(APIView):
    permission_classes = [IsManager]

    def get(self, request):
        rows = product_totals(request.user.company).filter(
            is_active=True, total__lte=F("reorder_level"))
        return Response(list(rows.values("sku", "name", "total",
                                         "reorder_level")))


class Valuation(APIView):
    permission_classes = [IsManager]

    def get(self, request):
        items = [{"sku": p.sku, "quantity": p.total, "value": p.total * p.avg_cost}
                 for p in product_totals(request.user.company)]
        return Response({"total": sum(i["value"] for i in items),
                         "items": items})

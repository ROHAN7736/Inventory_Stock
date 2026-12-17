from decimal import Decimal

from rest_framework import serializers
from rest_framework.exceptions import PermissionDenied

from accounts.models import Role

from .models import Movement, Product, Supplier, Warehouse
from .services import record_movement


class TenantSerializer(serializers.ModelSerializer):
    def get_fields(self):
        fields = super().get_fields()
        company = getattr(self.context["request"].user, "company", None)
        for field in fields.values():
            if (isinstance(field, serializers.PrimaryKeyRelatedField)
                    and field.queryset is not None):
                field.queryset = field.queryset.filter(company=company)
        return fields


class ProductSerializer(TenantSerializer):
    class Meta:
        model = Product
        exclude = ["company"]
        read_only_fields = ["avg_cost"]

    def validate_sku(self, value):
        others = Product.objects.filter(
            company=self.context["request"].user.company, sku=value)
        if self.instance:
            others = others.exclude(pk=self.instance.pk)
        if others.exists():
            raise serializers.ValidationError("SKU already exists.")
        return value


class WarehouseSerializer(TenantSerializer):
    class Meta:
        model = Warehouse
        exclude = ["company"]


class SupplierSerializer(TenantSerializer):
    class Meta:
        model = Supplier
        exclude = ["company"]


class MovementSerializer(TenantSerializer):
    quantity = serializers.DecimalField(
        max_digits=12, decimal_places=2, min_value=Decimal("0.01"))
    unit_cost = serializers.DecimalField(
        max_digits=12, decimal_places=2, min_value=Decimal(0), default=0)

    class Meta:
        model = Movement
        exclude = ["company"]
        read_only_fields = ["created_by"]

    def validate(self, data):
        kind = data["type"]
        source = data.get("from_warehouse")
        target = data.get("to_warehouse")
        valid = {
            "PURCHASE_IN": target and not source,
            "RETURN": target and not source,
            "SALE_OUT": source and not target,
            "TRANSFER": source and target and source != target,
            "ADJUSTMENT": bool(source) != bool(target),
        }
        if not valid[kind]:
            raise serializers.ValidationError(
                "Wrong warehouses for this type.")
        if data.get("supplier") and kind != "PURCHASE_IN":
            raise serializers.ValidationError(
                "Supplier is only for purchases.")
        if (self.context["request"].user.role == Role.STAFF
                and kind not in ("PURCHASE_IN", "SALE_OUT")):
            raise PermissionDenied("Staff can only record stock in and out.")
        return data

    def create(self, data):
        data.pop("company", None)
        return record_movement(self.context["request"].user, data)

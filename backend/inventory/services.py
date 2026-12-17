from decimal import Decimal

from django.db import transaction
from django.db.models import Sum
from rest_framework.exceptions import ValidationError

from accounts.tenancy import audit

from .models import Movement, MovementType, Product, StockLevel


def change_stock(user, product, warehouse, delta):
    level, _ = StockLevel.objects.get_or_create(
        product=product, warehouse=warehouse,
        defaults={"company": user.company})
    level.quantity += delta
    if delta < 0 and level.quantity < 0 and not user.company.allow_negative_stock:
        raise ValidationError("Not enough stock.")
    level.save()


@transaction.atomic
def record_movement(user, data):
    product = Product.objects.select_for_update().get(pk=data["product"].pk)
    qty = data["quantity"]

    if data["type"] == MovementType.PURCHASE_IN:
        total = StockLevel.objects.filter(product=product).aggregate(
            t=Sum("quantity"))["t"] or Decimal(0)
        if total <= 0:
            product.avg_cost = data["unit_cost"]
        else:
            value = total * product.avg_cost + qty * data["unit_cost"]
            product.avg_cost = round(value / (total + qty), 2)
        product.save()

    if data.get("from_warehouse"):
        change_stock(user, product, data["from_warehouse"], -qty)
    if data.get("to_warehouse"):
        change_stock(user, product, data["to_warehouse"], qty)

    movement = Movement.objects.create(
        company=user.company, created_by=user, **data)
    audit(user, "STOCK_MOVEMENT", f"{movement.type} {product.sku} {qty}")
    return movement

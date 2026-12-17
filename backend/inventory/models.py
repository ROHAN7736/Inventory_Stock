from django.db import models

from accounts.models import Company, User


class Owned(models.Model):
    company = models.ForeignKey(Company, on_delete=models.CASCADE)

    class Meta:
        abstract = True


def money():
    return models.DecimalField(max_digits=12, decimal_places=2, default=0)


class Product(Owned):
    sku = models.CharField(max_length=50)
    name = models.CharField(max_length=150)
    category = models.CharField(max_length=80, blank=True)
    unit = models.CharField(max_length=20, default="pcs")
    cost_price = money()
    selling_price = money()
    avg_cost = money()
    reorder_level = money()
    barcode = models.CharField(max_length=50, blank=True)
    is_active = models.BooleanField(default=True)

    class Meta:
        constraints = [models.UniqueConstraint(
            fields=["company", "sku"], name="unique_sku_per_company")]


class Warehouse(Owned):
    name = models.CharField(max_length=100)
    location = models.CharField(max_length=150, blank=True)


class Supplier(Owned):
    name = models.CharField(max_length=150)
    email = models.EmailField(blank=True)
    phone = models.CharField(max_length=20, blank=True)


class StockLevel(Owned):
    product = models.ForeignKey(Product, on_delete=models.PROTECT)
    warehouse = models.ForeignKey(Warehouse, on_delete=models.PROTECT)
    quantity = money()

    class Meta:
        constraints = [models.UniqueConstraint(
            fields=["product", "warehouse"], name="one_level_per_place")]


class MovementType(models.TextChoices):
    PURCHASE_IN = "PURCHASE_IN"
    SALE_OUT = "SALE_OUT"
    TRANSFER = "TRANSFER"
    ADJUSTMENT = "ADJUSTMENT"
    RETURN = "RETURN"


class Movement(Owned):
    type = models.CharField(max_length=20, choices=MovementType.choices)
    product = models.ForeignKey(Product, on_delete=models.PROTECT)
    from_warehouse = models.ForeignKey(Warehouse, on_delete=models.PROTECT,
                                       null=True, blank=True, related_name="+")
    to_warehouse = models.ForeignKey(Warehouse, on_delete=models.PROTECT,
                                     null=True, blank=True, related_name="+")
    supplier = models.ForeignKey(Supplier, on_delete=models.PROTECT,
                                 null=True, blank=True)
    quantity = money()
    unit_cost = money()
    reference = models.CharField(max_length=50, blank=True)
    note = models.TextField(blank=True)
    created_by = models.ForeignKey(User, on_delete=models.PROTECT)
    created_at = models.DateTimeField(auto_now_add=True)

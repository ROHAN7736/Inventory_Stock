from unittest.mock import patch

from rest_framework.test import APITestCase

from accounts.models import Company, User

from .models import Movement, Product, StockLevel, Warehouse
from .services import record_movement


class InventoryTests(APITestCase):
    def setUp(self):
        a = Company.objects.create(name="A")
        b = Company.objects.create(name="B")
        self.admin = User.objects.create_user(
            "a@a.com", "x", company=a, role="ADMIN")
        self.staff = User.objects.create_user("s@a.com", "x", company=a)
        self.other = User.objects.create_user(
            "b@b.com", "x", company=b, role="ADMIN")
        self.product = Product.objects.create(company=a, sku="P1", name="Pen")
        self.w1 = Warehouse.objects.create(company=a, name="One")
        self.w2 = Warehouse.objects.create(company=a, name="Two")
        StockLevel.objects.create(
            company=a, product=self.product, warehouse=self.w1, quantity=10)

    def test_tenant_isolation(self):
        self.client.force_authenticate(self.other)
        res = self.client.get(f"/api/v1/products/{self.product.pk}/")
        self.assertEqual(res.status_code, 404)

    def test_transfer_is_atomic(self):
        data = {"type": "TRANSFER", "product": self.product, "quantity": 4,
                "from_warehouse": self.w1, "to_warehouse": self.w2}
        with patch.object(Movement.objects, "create", side_effect=RuntimeError), \
                self.assertRaises(RuntimeError):
            record_movement(self.admin, data)
            
              
        self.assertEqual(StockLevel.objects.get(
            warehouse=self.w1).quantity, 10)
        self.assertFalse(StockLevel.objects.filter(warehouse=self.w2).exists())

    def test_negative_stock_rejected(self):
        self.client.force_authenticate(self.admin)
        res = self.client.post("/api/v1/movements/", {
            "type": "SALE_OUT", "product": self.product.pk,
            "from_warehouse": self.w1.pk, "quantity": 11})
        self.assertEqual(res.status_code, 400)

    def test_staff_cannot_create_product(self):
        self.client.force_authenticate(self.staff)
        res = self.client.post("/api/v1/products/", {"sku": "P2", "name": "X"})
        self.assertEqual(res.status_code, 403)

from django.core.management.base import BaseCommand

from accounts.models import Company, User
from inventory.models import Product, Warehouse
from inventory.services import record_movement


class Command(BaseCommand):
    def handle(self, *args, **options):
        if User.objects.filter(email="owner@seed.com").exists():
            self.stdout.write("Already seeded.")
            return
        company = Company.objects.create(name="Seed Traders")
        for role in ["ADMIN", "MANAGER", "STAFF"]:
            email = "owner@seed.com" if role == "ADMIN" else f"{role.lower()}@seed.com"
            User.objects.create_user(
                email, "Seed@12345", company=company, role=role)
        admin = User.objects.get(email="owner@seed.com")
        main = Warehouse.objects.create(company=company, name="Main")
        for sku, name, qty in [("PEN", "Pen", 100), ("BOOK", "Notebook", 3)]:
            product = Product.objects.create(
                company=company, sku=sku, name=name, reorder_level=5)
            record_movement(admin, {
                "type": "PURCHASE_IN", "product": product, "to_warehouse": main,
                "quantity": qty, "unit_cost": 10})
        self.stdout.write("Seeded.")

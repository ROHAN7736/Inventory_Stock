import uuid
from datetime import timedelta

from django.contrib.auth.models import AbstractUser, BaseUserManager
from django.db import models
from django.utils import timezone


class Company(models.Model):
    name=models.CharField(max_length=150)
    allow_negative_stock=models.BooleanField(default=False)
    created_at=models.DateTimeField(auto_now_add=True)


class Role(models.TextChoices):

    ADMIN="ADMIN"
    MANAGER ="MANAGER"
    STAFF="STAFF"

class UserManager(BaseUserManager):
    def create_user(self,email,password,**extra):

        user=self.model(email=email.lower(),**extra)
        user.set_password(password)
        user.save()
        return user

class User(AbstractUser):
    username=None
    email=models.EmailField(unique=True)
    company=models.ForeignKey(Company,on_delete=models.CASCADE,
                              null=True,
                              related_name="users")

    role=models.CharField(max_length=20,choices=Role.choices,default=Role.STAFF)

    USERNAME_FIELD="email"
    REQUIRED_FIELDS=[]
    objects=UserManager()

class Invitation(models.Model):
    company=models.ForeignKey(Company,on_delete=models.CASCADE)
    email=models.EmailField()
    role=models.CharField(max_length=20,choices=Role.choices)
    token=models.UUIDField(default=uuid.uuid4,unique=True)
    accepted=models.BooleanField(default=False)
    created_at=models.DateTimeField(auto_now_add=True)

    def is_valid(self):
        age=timezone.now() -self.created_at
        return not self.accepted and age < timedelta(days=7)

class AuditLog(models.Model):
    company=models.ForeignKey(Company,on_delete=models.CASCADE)
    user=models.ForeignKey(User,on_delete=models.CASCADE)
    action=models.CharField(max_length=50)
    detail=models.TextField(blank=True)
    created_at=models.DateTimeField(auto_now_add=True)
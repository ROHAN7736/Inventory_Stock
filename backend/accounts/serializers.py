from django.contrib.auth.password_validation import validate_password
from django.db import transaction
from rest_framework import serializers

from .models import Company, Role, User


def unused_email(value):
    value = value.lower()
    if User.objects.filter(email=value).exists():
        raise serializers.ValidationError("Email already registered")

    return value


class SignupSerializer(serializers.Serializer):

    company_name = serializers.CharField(max_length=150, write_only=True)
    email = serializers.EmailField(validators=[unused_email])
    password = serializers.CharField(
        write_only=True, validators=[validate_password])

    @transaction.atomic
    def create(self, data):
        company = Company.objects.create(name=data["company_name"])
        return User.objects.create_user(data["email"], data["password"],
                                        company=company, role=Role.ADMIN)


class InviteSerializer(serializers.Serializer):
    email = serializers.EmailField(validators=[unused_email])
    role = serializers.ChoiceField(choices=Role.choices)


class AcceptSerializer(serializers.Serializer):
    token = serializers.UUIDField()
    password = serializers.CharField(
        write_only=True, validators=[validate_password])


class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ['id', 'email', 'role', 'is_active']
        read_only_fields = ['email']

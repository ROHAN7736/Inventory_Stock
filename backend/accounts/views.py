import logging

from django.db import transaction
from rest_framework import generics, viewsets
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework_simplejwt.views import TokenObtainPairView

from .models import Invitation, User
from .permissions import IsAdmin
from .serializers import (
    AcceptSerializer,
    InviteSerializer,
    SignupSerializer,
    UserSerializer,
)
from .tenancy import TenantMixin, audit

# Create your views here.
logger = logging.getLogger(__name__)

class PublicAuth:
    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "auth"


class SignupView(PublicAuth, generics.CreateAPIView):
    serializer_class = SignupSerializer


class LoginView(TokenObtainPairView):
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "auth"


class MeView(generics.RetrieveAPIView):
    serializer_class = UserSerializer

    def get_object(self):
        return self.request.user


class InviteView(generics.GenericAPIView):
    serializer_class = InviteSerializer
    permission_classes = [IsAdmin]

    def post(self, request):
        data = self.get_serializer(data=request.data)
        data.is_valid(raise_exception=True)
        invite = Invitation.objects.create(company=request.user.company,
                                           **data.validated_data)
        link = f"http://localhost:5173/?token={invite.token}"
        logger.warning("Invite link: %s", link)
        audit(request.user, "USER_INVITED", invite.email)
        return Response({"invite_link": link}, status=201)


class AcceptInviteView(PublicAuth, generics.GenericAPIView):
    serializer_class = AcceptSerializer

    @transaction.atomic
    def post(self, request):
        data = self.get_serializer(data=request.data)
        data.is_valid(raise_exception=True)
        invite = Invitation.objects.select_for_update().filter(
            token=data.validated_data["token"]).first()
        if (not invite or not invite.is_valid()
                or User.objects.filter(email=invite.email).exists()):
            raise ValidationError("Invalid or expired invite.")
        user = User.objects.create_user(
            invite.email, data.validated_data["password"],
            company=invite.company, role=invite.role)
        invite.accepted = True
        invite.save()
        audit(user, "INVITE_ACCEPTED")
        return Response({"email": user.email}, status=201)


class UserViewSet(TenantMixin, viewsets.ModelViewSet):
    queryset = User.objects.order_by("id")
    serializer_class = UserSerializer
    permission_classes = [IsAdmin]
    http_method_names = ["get", "patch"]

    def perform_update(self, serializer):
        if serializer.instance == self.request.user:
            raise ValidationError("You cannot change your own account.")
        user = serializer.save()
        audit(self.request.user, "USER_UPDATED",
              f"{user.email} role={user.role} active={user.is_active}")

import logging
from smtplib import SMTPException

from django.conf import settings
from django.core import signing
from django.core.mail import send_mail
from django.db import IntegrityError, transaction
from django.urls import reverse
from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView, TokenVerifyView

from .serializers import (
    CitizenRegistrationSerializer,
    EmailTokenObtainPairSerializer,
    ForgotPasswordSerializer,
    LogoutSerializer,
    ResetPasswordSerializer,
    UserInfoSerializer,
)
from .email_verification import load_verification_token, make_verification_token
from .models import User
from .password_reset import get_user_from_password_reset_token, make_password_reset_token


logger = logging.getLogger(__name__)


def send_verification_email(user, request):
    token = make_verification_token(user)
    verify_path = reverse("verify-email")
    verify_url = request.build_absolute_uri(verify_path)
    # The API is POST-only; the link identifies the endpoint and the message
    # provides the token to submit in the JSON body.
    message = (
        "Verify your Civic Issue Management System account.\n\n"
        f"Verification endpoint: {verify_url}\n"
        "Send a POST request to that endpoint with this JSON body:\n"
        f'{{"token": "{token}"}}\n\n'
        f"This token expires in {settings.EMAIL_VERIFICATION_TOKEN_MAX_AGE_SECONDS // 3600} hours."
    )
    send_mail(
        subject="Verify your Civic Issue Management System account",
        message=message,
        from_email=settings.DEFAULT_FROM_EMAIL,
        recipient_list=[user.email],
        fail_silently=False,
    )


class CitizenRegistrationView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = CitizenRegistrationSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            with transaction.atomic():
                user = serializer.save()
                send_verification_email(user, request)
        except IntegrityError:
            # The database constraint also protects against concurrent registrations.
            return Response(
                {"email": ["An account with this email already exists."]},
                status=status.HTTP_400_BAD_REQUEST,
            )
        except (SMTPException, OSError):
            # Roll back the pending account if email submission fails, so the
            # user can safely retry registration instead of being stranded.
            return Response(
                {"email": ["Verification email could not be sent. Please try again later."]},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )
        return Response(
            {
                "detail": "Registration successful. Check your email to verify your account.",
                "user": UserInfoSerializer(user).data,
            },
            status=status.HTTP_201_CREATED,
        )


class VerifyEmailView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        token = request.data.get("token")
        if not isinstance(token, str) or not token:
            return Response(
                {"token": ["A verification token is required."]},
                status=status.HTTP_400_BAD_REQUEST,
            )
        try:
            payload = load_verification_token(token)
        except signing.SignatureExpired:
            return Response(
                {"token": ["The verification token has expired."]},
                status=status.HTTP_400_BAD_REQUEST,
            )
        except signing.BadSignature:
            return Response(
                {"token": ["The verification token is invalid."]},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if not isinstance(payload, dict) or not isinstance(payload.get("user_id"), int):
            return Response(
                {"token": ["The verification token is invalid."]},
                status=status.HTTP_400_BAD_REQUEST,
            )
        try:
            user = User.objects.get(pk=payload["user_id"])
        except User.DoesNotExist:
            return Response(
                {"token": ["The verification token is invalid."]},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if user.email.casefold() != str(payload.get("email", "")).casefold():
            return Response(
                {"token": ["The verification token is invalid."]},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if user.email_verified:
            return Response(
                {"detail": "This email address has already been verified."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        user.email_verified = True
        user.save(update_fields=["email_verified"])
        return Response({"detail": "Email verified successfully."}, status=status.HTTP_200_OK)


class ForgotPasswordView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = ForgotPasswordSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        email = serializer.validated_data["email"]
        user = User.objects.filter(email__iexact=email, is_active=True).first()
        if user is not None:
            token = make_password_reset_token(user)
            reset_url = request.build_absolute_uri(reverse("reset-password"))
            message = (
                "A password reset was requested for your Civic Issue Management System account.\n\n"
                f"Reset endpoint: {reset_url}\n"
                "Send a POST request to that endpoint with this JSON body:\n"
                f'{{"token": "{token}", "new_password": "<your new password>"}}\n\n'
                "If you did not request this reset, you can ignore this message."
            )
            try:
                send_mail(
                    subject="Reset your Civic Issue Management System password",
                    message=message,
                    from_email=settings.DEFAULT_FROM_EMAIL,
                    recipient_list=[user.email],
                    fail_silently=False,
                )
            except (SMTPException, OSError):
                # Keep the response identical for known and unknown addresses.
                logger.exception("Could not send a password-reset email")

        return Response(
            {"detail": "If an account exists for that email, password reset instructions have been sent."},
            status=status.HTTP_200_OK,
        )


class ResetPasswordView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = ResetPasswordSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        token = serializer.validated_data["token"]
        new_password = serializer.validated_data["new_password"]
        with transaction.atomic():
            # Recheck under a row lock so concurrent requests cannot consume the
            # same token twice. The password hash change invalidates the token.
            user = get_user_from_password_reset_token(token, for_update=True)
            if user is None or not user.is_active:
                return Response(
                    {"token": ["This password-reset token is invalid or expired."]},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            user.set_password(new_password)
            user.save(update_fields=["password"])

        return Response({"detail": "Password reset successfully."}, status=status.HTTP_200_OK)


class EmailTokenObtainPairView(TokenObtainPairView):
    permission_classes = [AllowAny]
    serializer_class = EmailTokenObtainPairSerializer


class EmailTokenRefreshView(TokenRefreshView):
    permission_classes = [AllowAny]


class EmailTokenVerifyView(TokenVerifyView):
    permission_classes = [AllowAny]


class LogoutView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        serializer = LogoutSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        try:
            refresh = RefreshToken(serializer.validated_data["refresh"])
        except TokenError:
            return Response(
                {"refresh": ["Invalid or expired refresh token."]},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if str(refresh.get("user_id")) != str(request.user.pk):
            return Response(
                {"refresh": ["This refresh token does not belong to the authenticated user."]},
                status=status.HTTP_403_FORBIDDEN,
            )

        try:
            refresh.blacklist()
        except TokenError:
            return Response(
                {"refresh": ["Invalid or expired refresh token."]},
                status=status.HTTP_400_BAD_REQUEST,
            )
        return Response(status=status.HTTP_204_NO_CONTENT)


class CurrentUserView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response(UserInfoSerializer(request.user).data)

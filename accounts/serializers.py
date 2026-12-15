import uuid

from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from rest_framework import serializers
from rest_framework.exceptions import AuthenticationFailed
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer

from .models import User
from .password_reset import get_user_from_password_reset_token


class UserInfoSerializer(serializers.ModelSerializer):
    name = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = ("id", "name", "email", "role")

    def get_name(self, user):
        return user.get_full_name().strip() or user.get_username()


class CitizenRegistrationSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=150, trim_whitespace=True)
    email = serializers.EmailField(max_length=254)
    password = serializers.CharField(write_only=True, trim_whitespace=False)

    def validate_name(self, value):
        name = " ".join(value.split())
        if not name:
            raise serializers.ValidationError("Enter your name.")
        return name

    def validate_email(self, value):
        normalized_email = value.strip().casefold()
        if User.objects.filter(email__iexact=normalized_email).exists():
            raise serializers.ValidationError("An account with this email already exists.")
        return normalized_email

    def validate(self, attrs):
        name_parts = attrs["name"].split(maxsplit=1)
        candidate_user = User(
            email=attrs["email"],
            first_name=name_parts[0],
            last_name=name_parts[1] if len(name_parts) > 1 else "",
        )
        try:
            validate_password(attrs["password"], user=candidate_user)
        except DjangoValidationError as exc:
            raise serializers.ValidationError({"password": exc.messages}) from exc
        return attrs

    def create(self, validated_data):
        name_parts = validated_data["name"].split(maxsplit=1)
        return User.objects.create_user(
            username=f"citizen_{uuid.uuid4().hex}",
            email=validated_data["email"],
            first_name=name_parts[0],
            last_name=name_parts[1] if len(name_parts) > 1 else "",
            password=validated_data["password"],
            role=User.Role.CITIZEN,
            email_verified=False,
        )


class EmailTokenObtainPairSerializer(TokenObtainPairSerializer):
    username_field = "email"
    default_error_messages = {
        **TokenObtainPairSerializer.default_error_messages,
        "no_active_account": "Invalid email or password.",
    }

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.fields["email"] = serializers.EmailField(write_only=True)

    def validate(self, attrs):
        attrs["email"] = attrs["email"].strip().casefold()
        data = super().validate(attrs)
        if not self.user.email_verified:
            raise AuthenticationFailed("Invalid email or password.")
        data["user"] = UserInfoSerializer(self.user).data
        return data


class LogoutSerializer(serializers.Serializer):
    refresh = serializers.CharField()


class ForgotPasswordSerializer(serializers.Serializer):
    email = serializers.EmailField(max_length=254)

    def validate_email(self, value):
        return value.strip().casefold()


class ResetPasswordSerializer(serializers.Serializer):
    token = serializers.CharField(write_only=True, trim_whitespace=False)
    new_password = serializers.CharField(write_only=True, trim_whitespace=False)

    def validate(self, attrs):
        user = get_user_from_password_reset_token(attrs["token"])
        if user is None or not user.is_active:
            raise serializers.ValidationError({"token": "This password-reset token is invalid or expired."})
        try:
            validate_password(attrs["new_password"], user=user)
        except DjangoValidationError as exc:
            raise serializers.ValidationError({"new_password": exc.messages}) from exc
        attrs["user"] = user
        return attrs

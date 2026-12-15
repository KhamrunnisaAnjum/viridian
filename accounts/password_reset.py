"""Secure password-reset token helpers using Django's built-in generator."""
import binascii

from django.contrib.auth import get_user_model
from django.contrib.auth.tokens import default_token_generator
from django.utils.encoding import force_bytes, force_str
from django.utils.http import urlsafe_base64_decode, urlsafe_base64_encode


def make_password_reset_token(user):
    """Return one opaque token containing a user id and Django's signed token."""
    uid = urlsafe_base64_encode(force_bytes(user.pk))
    return f"{uid}.{default_token_generator.make_token(user)}"


def get_user_from_password_reset_token(token, *, for_update=False):
    """Return the token's user only while the signed token remains valid."""
    if not isinstance(token, str):
        return None
    uid, separator, signed_token = token.partition(".")
    if not separator or not uid or not signed_token:
        return None

    user_model = get_user_model()
    users = user_model.objects
    if for_update:
        users = users.select_for_update()
    try:
        user_id = force_str(urlsafe_base64_decode(uid))
        user = users.get(pk=user_id)
    except (binascii.Error, TypeError, ValueError, OverflowError, UnicodeDecodeError, user_model.DoesNotExist):
        return None

    if not default_token_generator.check_token(user, signed_token):
        return None
    return user

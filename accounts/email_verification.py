"""Helpers for signed, time-limited citizen email verification."""
from django.conf import settings
from django.core import signing


TOKEN_SALT = "accounts.email-verification"


def make_verification_token(user):
    return signing.dumps(
        {"user_id": user.pk, "email": user.email},
        salt=TOKEN_SALT,
    )


def load_verification_token(token):
    return signing.loads(
        token,
        salt=TOKEN_SALT,
        max_age=settings.EMAIL_VERIFICATION_TOKEN_MAX_AGE_SECONDS,
    )

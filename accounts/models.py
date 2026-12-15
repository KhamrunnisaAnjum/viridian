from django.contrib.auth.models import AbstractUser
from django.db import models
from django.db.models import Q
from django.db.models.functions import Lower


class User(AbstractUser):
    """Shared account model used by citizens and staff roles."""

    class Role(models.TextChoices):
        CITIZEN = "CITIZEN", "Citizen"
        ADMIN = "ADMIN", "Admin"
        OFFICER = "OFFICER", "Officer"

    role = models.CharField(
        max_length=12,
        choices=Role.choices,
        default=Role.CITIZEN,
        db_index=True,
    )
    # Existing accounts remain trusted by default; registration explicitly opts out.
    email_verified = models.BooleanField(default=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                Lower("email"),
                condition=~Q(email=""),
                name="user_email_ci_uniq",
            ),
        ]

    def __str__(self):
        return self.get_username()

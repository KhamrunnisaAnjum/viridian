import json
import re

from django.core import mail
from django.db import IntegrityError, transaction
from django.test import SimpleTestCase, override_settings
from rest_framework import status
from rest_framework.test import APITestCase, APIRequestFactory

from .models import User
from .permissions import IsAdmin, IsCitizen, IsOfficer


REGISTER_URL = "/api/v1/accounts/register/"
LOGIN_URL = "/api/v1/accounts/login/"
REFRESH_URL = "/api/v1/accounts/token/refresh/"
VERIFY_URL = "/api/v1/accounts/token/verify/"
EMAIL_VERIFY_URL = "/api/v1/accounts/verify-email/"
FORGOT_PASSWORD_URL = "/api/v1/accounts/forgot-password/"
RESET_PASSWORD_URL = "/api/v1/accounts/reset-password/"
LOGOUT_URL = "/api/v1/accounts/logout/"
ME_URL = "/api/v1/accounts/me/"
PASSWORD = "Better!River9Stone"


class CitizenRegistrationTests(APITestCase):
    def registration_data(self, **overrides):
        data = {
            "name": "Ava Citizen",
            "email": "ava@example.com",
            "password": PASSWORD,
        }
        data.update(overrides)
        return data

    def test_successful_registration_hashes_password_and_sets_citizen_role(self):
        response = self.client.post(
            REGISTER_URL,
            self.registration_data(role=User.Role.ADMIN),
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        user = User.objects.get(email="ava@example.com")
        self.assertTrue(user.check_password(PASSWORD))
        self.assertNotEqual(user.password, PASSWORD)
        self.assertEqual(user.role, User.Role.CITIZEN)
        self.assertFalse(user.email_verified)
        self.assertEqual(response.data["user"]["role"], User.Role.CITIZEN)
        self.assertNotIn("password", response.data["user"])
        self.assertEqual(len(mail.outbox), 1)
        self.assertIn(EMAIL_VERIFY_URL, mail.outbox[0].body)

    def test_duplicate_email_is_rejected(self):
        self.client.post(REGISTER_URL, self.registration_data(), format="json")

        response = self.client.post(REGISTER_URL, self.registration_data(), format="json")

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("email", response.data)

    def test_case_insensitive_duplicate_email_is_rejected(self):
        self.client.post(REGISTER_URL, self.registration_data(), format="json")
        duplicate_data = self.registration_data(email="AVA@EXAMPLE.COM")

        response = self.client.post(REGISTER_URL, duplicate_data, format="json")

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("email", response.data)

    def test_database_constraint_blocks_case_variant_bypass(self):
        User.objects.create_user(
            username="first-citizen",
            email="same@example.com",
            password=PASSWORD,
        )

        with self.assertRaises(IntegrityError):
            with transaction.atomic():
                User.objects.create_user(
                    username="second-citizen",
                    email="SAME@example.com",
                    password=PASSWORD,
                )

    def test_required_fields_and_password_validation(self):
        missing = self.client.post(REGISTER_URL, {"name": "Ava"}, format="json")
        weak = self.client.post(
            REGISTER_URL,
            self.registration_data(email="weak@example.com", password="123"),
            format="json",
        )

        self.assertEqual(missing.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(weak.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("password", weak.data)


class AuthenticationApiTests(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            username="citizen-test",
            email="citizen@example.com",
            first_name="Ava",
            last_name="Citizen",
            password=PASSWORD,
            role=User.Role.CITIZEN,
        )

    def login(self, password=PASSWORD, email="citizen@example.com"):
        return self.client.post(
            LOGIN_URL,
            {"email": email, "password": password},
            format="json",
        )

    def test_login_uses_email_and_returns_tokens_and_safe_user_info(self):
        response = self.login(email="CITIZEN@EXAMPLE.COM")

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn("access", response.data)
        self.assertIn("refresh", response.data)
        self.assertEqual(response.data["user"]["email"], "citizen@example.com")
        self.assertEqual(response.data["user"]["name"], "Ava Citizen")
        self.assertNotIn("password", response.data["user"])
        self.assertNotIn("password", response.data)

    def test_incorrect_password_is_rejected(self):
        response = self.login(password="wrong-password")

        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)
        self.assertEqual(str(response.data["detail"]), "Invalid email or password.")

    def test_protected_profile_requires_access_token(self):
        anonymous_response = self.client.get(ME_URL)
        self.assertEqual(anonymous_response.status_code, status.HTTP_401_UNAUTHORIZED)

        login_response = self.login()
        self.client.credentials(
            HTTP_AUTHORIZATION=f"Bearer {login_response.data['access']}"
        )
        profile_response = self.client.get(ME_URL)

        self.assertEqual(profile_response.status_code, status.HTTP_200_OK)
        self.assertEqual(profile_response.data["id"], self.user.id)

    def test_access_token_verification(self):
        login_response = self.login()

        response = self.client.post(
            VERIFY_URL,
            {"token": login_response.data["access"]},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)

    def test_refresh_returns_a_new_access_token(self):
        login_response = self.login()

        response = self.client.post(
            REFRESH_URL,
            {"refresh": login_response.data["refresh"]},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn("access", response.data)

    def test_logout_blacklists_the_users_refresh_token(self):
        login_response = self.login()
        self.client.credentials(
            HTTP_AUTHORIZATION=f"Bearer {login_response.data['access']}"
        )

        logout_response = self.client.post(
            LOGOUT_URL,
            {"refresh": login_response.data["refresh"]},
            format="json",
        )
        refresh_response = self.client.post(
            REFRESH_URL,
            {"refresh": login_response.data["refresh"]},
            format="json",
        )

        self.assertEqual(logout_response.status_code, status.HTTP_204_NO_CONTENT)
        self.assertEqual(refresh_response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_admin_and_officer_accounts_can_still_log_in(self):
        for role, username, email in (
            (User.Role.ADMIN, "test-admin-login", "admin-login@example.com"),
            (User.Role.OFFICER, "test-officer-login", "officer-login@example.com"),
        ):
            with self.subTest(role=role):
                User.objects.create_user(
                    username=username,
                    email=email,
                    password=PASSWORD,
                    role=role,
                    email_verified=True,
                )
                response = self.login(email=email)
                self.assertEqual(response.status_code, status.HTTP_200_OK)
                self.assertEqual(response.data["user"]["role"], role)


class EmailVerificationApiTests(APITestCase):
    def register(self, email="verify@example.com"):
        response = self.client.post(
            REGISTER_URL,
            {
                "name": "Verify User",
                "email": email,
                "password": PASSWORD,
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED, response.data)
        token_match = re.search(r'JSON body:\s*(\{"token": ".*"\})', mail.outbox[-1].body)
        self.assertIsNotNone(token_match)
        return email, json.loads(token_match.group(1))["token"]

    def test_registration_sends_verification_email_with_api_link_and_token(self):
        email, token = self.register()
        user = User.objects.get(email=email)

        self.assertFalse(user.email_verified)
        self.assertEqual(mail.outbox[-1].to, [email])
        self.assertIn(EMAIL_VERIFY_URL, mail.outbox[-1].body)
        self.assertIn(token, mail.outbox[-1].body)

    def test_valid_token_verifies_user_and_allows_login(self):
        email, token = self.register()

        response = self.client.post(EMAIL_VERIFY_URL, {"token": token}, format="json")

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertTrue(User.objects.get(email=email).email_verified)
        login = self.client.post(LOGIN_URL, {"email": email, "password": PASSWORD}, format="json")
        self.assertEqual(login.status_code, status.HTTP_200_OK)

    def test_invalid_token_is_rejected(self):
        response = self.client.post(EMAIL_VERIFY_URL, {"token": "not-a-valid-token"}, format="json")
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_expired_token_is_rejected(self):
        _, token = self.register()
        with override_settings(EMAIL_VERIFICATION_TOKEN_MAX_AGE_SECONDS=-1):
            response = self.client.post(EMAIL_VERIFY_URL, {"token": token}, format="json")
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("expired", str(response.data["token"][0]).lower())

    def test_reusing_verified_token_is_rejected(self):
        email, token = self.register()
        first = self.client.post(EMAIL_VERIFY_URL, {"token": token}, format="json")
        second = self.client.post(EMAIL_VERIFY_URL, {"token": token}, format="json")

        self.assertEqual(first.status_code, status.HTTP_200_OK)
        self.assertEqual(second.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertTrue(User.objects.get(email=email).email_verified)

    def test_unverified_user_cannot_log_in(self):
        User.objects.create_user(
            username="pending-citizen",
            email="pending@example.com",
            password=PASSWORD,
            email_verified=False,
        )

        response = self.client.post(
            LOGIN_URL,
            {"email": "pending@example.com", "password": PASSWORD},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)
        self.assertEqual(str(response.data["detail"]), "Invalid email or password.")


class PasswordResetApiTests(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            username="password-reset-user",
            email="reset@example.com",
            password=PASSWORD,
            first_name="Reset User",
            email_verified=True,
        )

    def request_reset(self, email="reset@example.com"):
        response = self.client.post(FORGOT_PASSWORD_URL, {"email": email}, format="json")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        return response

    def token_from_latest_email(self):
        token_match = re.search(r'"token": "([^"]+)"', mail.outbox[-1].body)
        self.assertIsNotNone(token_match)
        return token_match.group(1)

    def test_successful_reset_allows_login_with_new_password(self):
        self.request_reset()
        message = mail.outbox[-1]
        token = self.token_from_latest_email()

        response = self.client.post(
            RESET_PASSWORD_URL,
            {"token": token, "new_password": "New!Password72River"},
            format="json",
        )
        login = self.client.post(
            LOGIN_URL,
            {"email": self.user.email, "password": "New!Password72River"},
            format="json",
        )

        self.assertEqual(message.to, [self.user.email])
        self.assertIn(RESET_PASSWORD_URL, message.body)
        self.assertEqual(response.status_code, status.HTTP_200_OK, response.data)
        self.assertEqual(login.status_code, status.HTTP_200_OK)

    def test_invalid_token_is_rejected(self):
        response = self.client.post(
            RESET_PASSWORD_URL,
            {"token": "invalid-token", "new_password": "New!Password72River"},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_expired_token_is_rejected(self):
        self.request_reset()
        token = self.token_from_latest_email()
        with override_settings(PASSWORD_RESET_TIMEOUT=-1):
            response = self.client.post(
                RESET_PASSWORD_URL,
                {"token": token, "new_password": "New!Password72River"},
                format="json",
            )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("invalid or expired", str(response.data["token"][0]).lower())

    def test_reset_token_cannot_be_reused(self):
        self.request_reset()
        token = self.token_from_latest_email()
        body = {"token": token, "new_password": "New!Password72River"}
        first = self.client.post(RESET_PASSWORD_URL, body, format="json")
        second = self.client.post(RESET_PASSWORD_URL, body, format="json")

        self.assertEqual(first.status_code, status.HTTP_200_OK)
        self.assertEqual(second.status_code, status.HTTP_400_BAD_REQUEST)

    def test_unknown_email_gets_same_generic_response_without_email(self):
        known_response = self.request_reset()
        known_body = known_response.data
        mail.outbox.clear()

        unknown_response = self.request_reset("unknown@example.com")

        self.assertEqual(unknown_response.data, known_body)
        self.assertEqual(len(mail.outbox), 0)

    def test_new_password_uses_django_password_validators(self):
        self.request_reset()
        token = self.token_from_latest_email()

        response = self.client.post(
            RESET_PASSWORD_URL,
            {"token": token, "new_password": "123"},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("new_password", response.data)


class RolePermissionTests(SimpleTestCase):
    def test_each_role_permission_allows_only_its_matching_role(self):
        factory = APIRequestFactory()
        permission_by_role = {
            User.Role.CITIZEN: IsCitizen,
            User.Role.ADMIN: IsAdmin,
            User.Role.OFFICER: IsOfficer,
        }

        for role, expected_permission in permission_by_role.items():
            request = factory.get("/")
            request.user = User(username=f"user-{role.lower()}", role=role)

            for permission_class in permission_by_role.values():
                self.assertEqual(
                    permission_class().has_permission(request, None),
                    permission_class is expected_permission,
                )

        anonymous_request = factory.get("/")
        from django.contrib.auth.models import AnonymousUser

        anonymous_request.user = AnonymousUser()
        for permission_class in permission_by_role.values():
            self.assertFalse(permission_class().has_permission(anonymous_request, None))

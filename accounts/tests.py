from django.db import IntegrityError, transaction
from django.test import SimpleTestCase
from rest_framework import status
from rest_framework.test import APITestCase, APIRequestFactory

from .models import User
from .permissions import IsAdmin, IsCitizen, IsOfficer


REGISTER_URL = "/api/v1/accounts/register/"
LOGIN_URL = "/api/v1/accounts/login/"
REFRESH_URL = "/api/v1/accounts/token/refresh/"
VERIFY_URL = "/api/v1/accounts/token/verify/"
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
        self.assertEqual(response.data["user"]["role"], User.Role.CITIZEN)
        self.assertNotIn("password", response.data["user"])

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

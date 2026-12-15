from datetime import timedelta
from django.utils import timezone
from rest_framework.test import APITestCase
from rest_framework_simplejwt.tokens import RefreshToken

from accounts.models import User
from grievances.models import Category, Grievance
from .models import Notification


class HandoffTests(APITestCase):
    root = "/api/v1/administration/grievances/"

    @classmethod
    def setUpTestData(cls):
        cls.admin, cls.owner, cls.other, cls.officer, cls.outsider = [
            User.objects.create_user(username=str(i), role=role)
            for i, role in enumerate(["ADMIN", "CITIZEN", "CITIZEN", "OFFICER", "OFFICER"])
        ]
        cls.case = Grievance.objects.create(
            citizen=cls.owner, title="Street repair", description="Damaged pavement",
            category=Category.objects.first(), location="Park Road"
        )
        cls.detail = cls.root + str(cls.case.pk) + "/"

    def test_assignment_and_visibility(self):
        self.client.force_authenticate(self.admin)
        assign = self.detail + "assign/"
        self.assertEqual(self.client.patch(assign, {"assigned_officer": self.owner.pk}).status_code, 400)
        self.assertEqual(self.client.patch(assign, {"assigned_officer": self.officer.pk}).status_code, 200)
        self.client.force_authenticate(self.outsider)
        self.assertEqual(self.client.get(self.root).data["count"], 0)
        self.assertEqual(self.client.get(self.detail + "history/").status_code, 404)
        self.assertEqual(self.client.patch(self.detail + "update_status/", {"status": "RESOLVED"}).status_code, 404)
        self.client.force_authenticate(self.officer)
        self.assertEqual(self.client.patch(assign, {"assigned_officer": self.outsider.pk}).status_code, 403)
        self.assertEqual(self.client.get("/api/v1/administration/dashboard/stats/").status_code, 403)
        self.assertEqual(self.client.patch(self.detail + "update_status/", {"status": "REJECTED"}).status_code, 400)
        for state in ["IN_PROGRESS", "RESOLVED"]:
            response = self.client.patch(self.detail + "update_status/", {"status": state, "resolution_notes": "Fixed"})
            self.assertEqual(response.status_code, 200)
        self.assertEqual(len(self.client.get(self.detail + "history/").data), 3)
        self.client.force_authenticate(self.other)
        notification = Notification.objects.filter(recipient=self.owner).first()
        url = f"/api/v1/notifications/{notification.pk}/mark_read/"
        self.assertEqual(self.client.patch(url).status_code, 404)
        self.assertEqual(self.client.get(self.root).status_code, 403)
        self.client.force_authenticate(self.owner)
        self.assertEqual(self.client.patch(url).status_code, 200)
        case = self.client.get(f"/api/v1/grievances/{self.case.pk}/").data
        self.assertEqual(case["resolution"], "Fixed")
        self.assertEqual(case["history"][-1]["status"], "RESOLVED")

    def test_department_lifecycle(self):
        self.client.force_authenticate(self.admin)
        root = "/api/v1/administration/departments/"
        response = self.client.post(root, {"name": "Gardens"})
        self.assertEqual(response.status_code, 201)
        detail = root + str(response.data["id"]) + "/"
        self.assertEqual(self.client.patch(detail, {"name": "Parks"}).data["name"], "Parks")
        self.assertEqual(self.client.delete(detail).status_code, 204)
        self.assertFalse(self.client.get(detail).data["is_active"])
        self.assertTrue(self.client.patch(detail, {"is_active": True}).data["is_active"])
        self.client.force_authenticate(self.officer)
        self.assertEqual(self.client.get(root).status_code, 403)

    def test_counts_and_pages(self):
        for i in range(12):
            Grievance.objects.create(citizen=self.owner, category=self.case.category,
                                     title=f"Water {i}", location="Hill", description="Broken pipe")
        self.client.force_authenticate(self.admin)
        stats = self.client.get("/api/v1/administration/dashboard/stats/").data
        self.assertEqual(stats["total_grievances"], 13)
        self.assertEqual(stats["status_breakdown"]["SUBMITTED"], 13)
        self.assertEqual(self.client.get(self.root + "?area=Hill&search=Water").data["count"], 12)
        self.assertEqual(len(self.client.get(self.root + "?page=2").data["results"]), 3)
        self.client.force_authenticate(self.owner)
        self.assertEqual(len(self.client.get("/api/v1/grievances/?page=2&search=Water").data["results"]), 2)

    def test_expired_access_and_refresh(self):
        token = RefreshToken.for_user(self.owner)
        access = token.access_token
        access.set_exp(from_time=timezone.now(), lifetime=timedelta(minutes=-1))
        self.client.credentials(HTTP_AUTHORIZATION="Bearer " + str(access))
        self.assertEqual(self.client.get("/api/v1/accounts/me/").status_code, 401)
        self.client.credentials()
        result = self.client.post("/api/v1/accounts/token/refresh/", {"refresh": str(token)})
        self.assertEqual(result.status_code, 200)
        self.client.credentials(HTTP_AUTHORIZATION="Bearer " + result.data["access"])
        self.assertEqual(self.client.get("/api/v1/accounts/me/").status_code, 200)

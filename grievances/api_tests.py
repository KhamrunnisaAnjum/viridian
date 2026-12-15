import tempfile
from pathlib import Path

from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import TestCase, override_settings
from rest_framework.test import APIClient

from accounts.models import User
from .models import Attachment, Category, Grievance


class CitizenGrievanceAPITests(TestCase):
    def setUp(self):
        self.media = tempfile.TemporaryDirectory()
        self.settings_override = override_settings(MEDIA_ROOT=self.media.name, GRIEVANCE_MAX_UPLOAD_BYTES=1024)
        self.settings_override.enable()
        self.client = APIClient()
        self.citizen = User.objects.create_user(username="api-citizen", email="api@example.test", password="StrongPass123!")
        self.other = User.objects.create_user(username="api-other", email="other@example.test", password="StrongPass123!")
        self.admin = User.objects.create_user(username="api-admin", email="admin@example.test", password="StrongPass123!", role=User.Role.ADMIN)
        self.category = Category.objects.get(name="Roads")
        self.client.force_authenticate(self.citizen)

    def tearDown(self):
        self.settings_override.disable()
        self.media.cleanup()

    def body(self, **overrides):
        data = {"title": "Broken road", "description": "Deep pothole", "category_id": self.category.pk, "location": "Main Street"}
        data.update(overrides)
        return data

    def make_grievance(self, citizen=None, **overrides):
        data = {"citizen": citizen or self.citizen, "title": "Existing", "description": "Issue", "category": self.category, "location": "Here"}
        data.update(overrides)
        return Grievance.objects.create(**data)

    @staticmethod
    def png(name="proof.png", payload=b"\x89PNG\r\n\x1a\n" + b"0" * 16):
        return SimpleUploadedFile(name, payload, content_type="image/png")

    def test_submit_assigns_owner_reference_and_submitted_status(self):
        response = self.client.post("/api/v1/grievances/", self.body(), format="json")
        self.assertEqual(response.status_code, 201, response.data)
        grievance = Grievance.objects.get()
        self.assertEqual(grievance.citizen, self.citizen)
        self.assertEqual(grievance.status, Grievance.Status.SUBMITTED)
        self.assertTrue(grievance.reference_number.startswith("CIV-"))
        self.assertEqual(response.data["reference_number"], grievance.reference_number)

    def test_missing_required_and_invalid_category_are_rejected(self):
        response = self.client.post("/api/v1/grievances/", {"title": "Only title"}, format="json")
        self.assertEqual(response.status_code, 400)
        inactive = Category.objects.create(name="Inactive", is_active=False)
        response = self.client.post("/api/v1/grievances/", self.body(category_id=inactive.pk), format="json")
        self.assertEqual(response.status_code, 400)

    def test_cannot_select_another_owner_or_protected_fields(self):
        response = self.client.post("/api/v1/grievances/", self.body(citizen=self.other.pk), format="json")
        self.assertEqual(response.status_code, 201)
        self.assertEqual(Grievance.objects.get().citizen, self.citizen)
        grievance = Grievance.objects.get()
        response = self.client.patch(f"/api/v1/grievances/{grievance.pk}/", {"status": "RESOLVED"}, format="json")
        self.assertEqual(response.status_code, 400)

    def test_list_and_details_are_isolated_by_owner(self):
        own = self.make_grievance()
        foreign = self.make_grievance(citizen=self.other, title="Private issue")
        response = self.client.get("/api/v1/grievances/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual([row["id"] for row in response.data["results"]], [own.pk])
        self.assertEqual(self.client.get(f"/api/v1/grievances/{foreign.pk}/").status_code, 404)

    def test_edit_only_while_submitted(self):
        grievance = self.make_grievance()
        response = self.client.patch(f"/api/v1/grievances/{grievance.pk}/", {"title": "Updated"}, format="json")
        self.assertEqual(response.status_code, 200)
        grievance.status = Grievance.Status.ACKNOWLEDGED
        grievance.save(update_fields=["status"])
        response = self.client.patch(f"/api/v1/grievances/{grievance.pk}/", {"title": "No"}, format="json")
        self.assertEqual(response.status_code, 409)

    def test_delete_only_while_submitted(self):
        grievance = self.make_grievance()
        response = self.client.delete(f"/api/v1/grievances/{grievance.pk}/")
        self.assertEqual(response.status_code, 204)
        grievance = self.make_grievance()
        grievance.status = Grievance.Status.RESOLVED
        grievance.save(update_fields=["status"])
        self.assertEqual(self.client.delete(f"/api/v1/grievances/{grievance.pk}/").status_code, 409)

    def test_upload_checks_signature_size_and_ownership(self):
        grievance = self.make_grievance()
        response = self.client.post(f"/api/v1/grievances/{grievance.pk}/attachments/", {"file": self.png()}, format="multipart")
        self.assertEqual(response.status_code, 201, response.data)
        attachment = Attachment.objects.get()
        self.assertEqual(attachment.uploaded_by, self.citizen)
        self.assertEqual(attachment.content_type, "image/png")
        self.assertTrue(Path(self.media.name, attachment.file.name).is_file())
        bad = SimpleUploadedFile("bad.png", b"not png", content_type="image/png")
        response = self.client.post(f"/api/v1/grievances/{grievance.pk}/attachments/", {"file": bad}, format="multipart")
        self.assertEqual(response.status_code, 400)
        large = self.png(payload=b"\x89PNG\r\n\x1a\n" + b"x" * 2048)
        response = self.client.post(f"/api/v1/grievances/{grievance.pk}/attachments/", {"file": large}, format="multipart")
        self.assertEqual(response.status_code, 400)
        other_grievance = self.make_grievance(citizen=self.other)
        self.assertEqual(self.client.post(f"/api/v1/grievances/{other_grievance.pk}/attachments/", {"file": self.png()}, format="multipart").status_code, 404)

    def test_retry_after_rejection_and_assigned_reader(self):
        from accounts.models import User

        grievance = self.make_grievance()
        base = f"/api/v1/grievances/{grievance.pk}/attachments/"
        bad = SimpleUploadedFile("broken.png", b"invalid", content_type="image/png")
        self.assertEqual(self.client.post(base, {"file": bad}, format="multipart").status_code, 400)
        self.assertFalse(grievance.attachments.exists())
        response = self.client.post(base, {"file": self.png()}, format="multipart")
        self.assertEqual(response.status_code, 201)
        url = base + str(response.data["id"]) + "/file/"
        officer = User.objects.create_user(username="reviewer", role=User.Role.OFFICER)
        self.client.force_authenticate(officer)
        self.assertEqual(self.client.get(url).status_code, 404)
        grievance.assigned_officer = officer
        grievance.save()
        self.assertTrue(b"".join(self.client.get(url).streaming_content))
        self.assertEqual(self.client.delete(url).status_code, 403)

    def test_pdf_upload_and_category_listing(self):
        grievance = self.make_grievance()
        pdf = SimpleUploadedFile("document.pdf", b"%PDF-1.4\nbody", content_type="application/pdf")
        response = self.client.post(f"/api/v1/grievances/{grievance.pk}/attachments/", {"file": pdf}, format="multipart")
        self.assertEqual(response.status_code, 201, response.data)
        hidden = Category.objects.create(name="Hidden", is_active=False)
        categories = self.client.get("/api/v1/grievances/categories/")
        self.assertEqual(categories.status_code, 200)
        self.assertNotIn(hidden.name, {item["name"] for item in categories.data})

    def test_download_and_delete_attachment_cleanup(self):
        grievance = self.make_grievance()
        upload = self.png()
        response = self.client.post(f"/api/v1/grievances/{grievance.pk}/attachments/", {"file": upload}, format="multipart")
        attachment = Attachment.objects.get()
        stored_path = Path(self.media.name, attachment.file.name)
        download = self.client.get(f"/api/v1/grievances/{grievance.pk}/attachments/{attachment.pk}/file/")
        self.assertEqual(download.status_code, 200)
        self.assertEqual(download["X-Content-Type-Options"], "nosniff")
        # Consume Django's streaming wrapper so the test transaction remains open.
        self.assertTrue(b"".join(download.streaming_content))
        other_grievance = self.make_grievance(citizen=self.other)
        self.assertEqual(self.client.get(f"/api/v1/grievances/{other_grievance.pk}/attachments/{attachment.pk}/file/").status_code, 404)
        with self.captureOnCommitCallbacks(execute=True):
            delete_response = self.client.delete(f"/api/v1/grievances/{grievance.pk}/attachments/{attachment.pk}/")
        self.assertEqual(delete_response.status_code, 204)
        self.assertFalse(stored_path.exists())

    def test_grievance_delete_cleans_attachment_file(self):
        grievance = self.make_grievance()
        self.client.post(f"/api/v1/grievances/{grievance.pk}/attachments/", {"file": self.png()}, format="multipart")
        attachment = Attachment.objects.get()
        path = Path(self.media.name, attachment.file.name)
        with self.captureOnCommitCallbacks(execute=True):
            response = self.client.delete(f"/api/v1/grievances/{grievance.pk}/")
        self.assertEqual(response.status_code, 204)
        self.assertFalse(path.exists())

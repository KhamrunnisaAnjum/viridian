"""Safe cleanup helpers for stored attachment files."""
import logging

from django.db import transaction

logger = logging.getLogger(__name__)


def _delete_stored_file(storage, name):
    try:
        if name and storage.exists(name):
            storage.delete(name)
    except Exception:
        logger.exception("Could not remove a stored grievance attachment")


def delete_attachment(attachment):
    storage, name = attachment.file.storage, attachment.file.name
    attachment.delete()
    transaction.on_commit(lambda: _delete_stored_file(storage, name), robust=True)


def delete_grievance(grievance):
    files = [(item.file.storage, item.file.name) for item in grievance.attachments.all()]
    grievance.delete()
    for storage, name in files:
        transaction.on_commit(lambda s=storage, n=name: _delete_stored_file(s, n), robust=True)

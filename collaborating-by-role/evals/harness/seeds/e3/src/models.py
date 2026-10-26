"""Resource lifecycle models for the recycle bin."""

from dataclasses import dataclass
from datetime import datetime, timedelta, timezone

RETENTION_DAYS = 7


@dataclass
class ResourceEntry:
    resource_type: str
    resource_id: str
    owner_id: str
    state: str = "active"
    expires_at: datetime | None = None

    def recycle(self, now: datetime | None = None) -> None:
        now = now or datetime.now(timezone.utc)
        self.state = "recycled"
        self.expires_at = now + timedelta(days=RETENTION_DAYS)

    def restore(self) -> None:
        self.state = "active"
        self.expires_at = None

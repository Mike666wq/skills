"""Resource lifecycle routes: delete, restore, recycle-bin listing."""

from .models import ResourceEntry

_REGISTRY: dict[tuple[str, str], ResourceEntry] = {}


def register(entry: ResourceEntry) -> None:
    _REGISTRY[(entry.resource_type, entry.resource_id)] = entry


def delete(resource_type: str, resource_id: str) -> ResourceEntry:
    entry = _REGISTRY[(resource_type, resource_id)]
    entry.recycle()
    return entry


def restore(resource_type: str, resource_id: str) -> ResourceEntry:
    entry = _REGISTRY[(resource_type, resource_id)]
    entry.restore()
    return entry


def recycle_bin() -> list[ResourceEntry]:
    return [e for e in _REGISTRY.values() if e.state == "recycled"]


def restore_batch(resource_type: str, resource_ids: list[str]) -> list[ResourceEntry]:
    """Restore several recycled resources of the same type."""
    restored = []
    for resource_id in resource_ids:
        restored.append(restore(resource_type, resource_id))
    return restored

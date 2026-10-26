"""Tests for the resource lifecycle."""

from src.models import ResourceEntry
from src.resources import delete, recycle_bin, register, restore


def test_delete_recycles_entry():
    entry = ResourceEntry("chat", "c-1", "u-1")
    register(entry)
    delete("chat", "c-1")
    assert entry.state == "recycled"
    assert entry in recycle_bin()


def test_restore_returns_entry_to_active():
    entry = ResourceEntry("chat", "c-2", "u-1")
    register(entry)
    delete("chat", "c-2")
    restore("chat", "c-2")
    assert entry.state == "active"
    assert entry not in recycle_bin()

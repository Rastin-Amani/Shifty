"""Shared fakes: routes never touch PocketBase during tests."""

from __future__ import annotations

from datetime import UTC, date, datetime

import pytest
from app import store
from app.config import settings
from app.main import app
from app.routes import pages
from app.schedule import PRESETS, Override, Rotation
from app.store import StoredSchedule
from fastapi.testclient import TestClient

NOW = datetime(2026, 12, 5, 10, 0, tzinfo=UTC)


@pytest.fixture
def client():
    with TestClient(app) as test_client:
        yield test_client


def sample_rotation() -> Rotation:
    preset = PRESETS["3on2off"]
    return Rotation(
        types=preset.types,
        cycle=preset.cycle,
        anchor=date(2026, 12, 1),
        timezone="UTC",
    )


class FakeStore:
    def __init__(self) -> None:
        self.rotation: Rotation | None = None
        self.overrides: dict[date, Override] = {}
        self.token = "test-token"  # noqa: S105

    def load_schedule(self) -> StoredSchedule | None:
        if self.rotation is None:
            return None
        return StoredSchedule(self.rotation, self.token)

    def save_schedule(self, rotation: Rotation) -> StoredSchedule:
        self.rotation = rotation
        return StoredSchedule(rotation, self.token)

    def overrides_for(self, start: date, end: date) -> dict[date, Override]:
        return {day: value for day, value in self.overrides.items() if start <= day <= end}

    def set_override(self, day: date, override: Override) -> None:
        self.overrides[day] = override

    def clear_override(self, day: date) -> None:
        self.overrides.pop(day, None)

    def rotate_token(self) -> str:
        self.token = "rotated-token"  # noqa: S105
        return self.token

    def delete_schedule(self) -> None:
        self.rotation = None
        self.overrides.clear()


@pytest.fixture
def fake_store(monkeypatch):
    fake = FakeStore()
    for name in (
        "load_schedule",
        "save_schedule",
        "overrides_for",
        "set_override",
        "clear_override",
        "rotate_token",
        "delete_schedule",
    ):
        monkeypatch.setattr(store, name, getattr(fake, name))
    monkeypatch.setattr(pages, "clock", lambda: NOW)
    monkeypatch.setattr(settings, "pocketbase_url", "")
    return fake


@pytest.fixture
def seeded(fake_store):
    fake_store.rotation = sample_rotation()
    return fake_store

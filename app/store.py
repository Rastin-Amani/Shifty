"""PocketBase repository for the single local user.

The schedule is one record, read and written whole; an override is one record
per date. Every call is server-side with a superuser token, so the collections
stay closed to the public API. No new dependency: stdlib urllib does the HTTP.
"""

from __future__ import annotations

import json
import secrets
import time as clock
from dataclasses import dataclass
from datetime import UTC, date, datetime, time
from typing import Any
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode, urlparse
from urllib.request import Request, urlopen

from app.config import settings
from app.schedule import Override, Rotation, ShiftType

USER_ID = "local"
PAGE_SIZE = 500
TOKEN_TTL = 1800.0

_auth: tuple[str, float] = ("", 0.0)


class StoreError(RuntimeError):
    """The schedule database could not be reached, read, or written."""


@dataclass(frozen=True)
class StoredSchedule:
    rotation: Rotation
    token: str


# ── HTTP ────────────────────────────────────────────────────────────────────


def _message(error: HTTPError) -> str:
    try:
        detail = json.loads(error.read() or b"{}")
    except ValueError:
        detail = {}
    return str(detail.get("message") or f"The schedule database returned {error.code}.")


def _token(force: bool = False) -> str:
    global _auth
    value, expires = _auth
    if not force and value and clock.monotonic() < expires:
        return value
    if not settings.pocketbase_identity or not settings.pocketbase_password:
        raise StoreError(
            "The schedule database needs POCKETBASE_IDENTITY and POCKETBASE_PASSWORD in .env."
        )
    payload = _call(
        "POST",
        "/api/collections/_superusers/auth-with-password",
        body={
            "identity": settings.pocketbase_identity,
            "password": settings.pocketbase_password,
        },
        auth=False,
    )
    value = str(payload.get("token") or "")
    if not value:
        raise StoreError("The schedule database did not return a token.")
    _auth = (value, clock.monotonic() + TOKEN_TTL)
    return value


def _call(
    method: str,
    path: str,
    *,
    body: dict[str, Any] | None = None,
    query: dict[str, Any] | None = None,
    auth: bool = True,
    retry: bool = True,
) -> dict[str, Any]:
    if not settings.pocketbase_url:
        raise StoreError("The schedule database is not configured. Set POCKETBASE_URL in .env.")
    url = settings.pocketbase_url.rstrip("/") + path
    if urlparse(url).scheme not in {"http", "https"}:
        raise StoreError("POCKETBASE_URL must start with http:// or https://.")
    if query:
        url = f"{url}?{urlencode(query)}"
    data = json.dumps(body).encode("utf-8") if body is not None else None
    request = Request(url, data=data, method=method)  # noqa: S310
    request.add_header("Accept", "application/json")
    # Cloudflare in front of the instance rejects the default Python-urllib
    # signature (error 1010), so identify the app instead.
    request.add_header("User-Agent", f"{settings.app_name}/{settings.app_version}")
    if data is not None:
        request.add_header("Content-Type", "application/json")
    if auth:
        request.add_header("Authorization", _token())
    try:
        with urlopen(request, timeout=settings.pocketbase_timeout) as response:  # noqa: S310
            raw = response.read()
    except HTTPError as error:
        if error.code == 401 and auth and retry:
            _token(force=True)
            return _call(method, path, body=body, query=query, auth=auth, retry=False)
        raise StoreError(_message(error)) from error
    except (URLError, TimeoutError) as error:
        raise StoreError("The schedule database is unreachable.") from error
    return json.loads(raw) if raw else {}


# ── Records ─────────────────────────────────────────────────────────────────


def _records(collection: str, query: dict[str, Any]) -> list[dict[str, Any]]:
    items: list[dict[str, Any]] = []
    page = 1
    while True:
        payload = _call(
            "GET",
            f"/api/collections/{collection}/records",
            query={**query, "perPage": PAGE_SIZE, "page": page},
        )
        batch = payload.get("items") or []
        items.extend(batch)
        if len(batch) < PAGE_SIZE:
            return items
        page += 1


def _json_value(value: Any) -> Any:
    return json.loads(value) if isinstance(value, str) else value


def _parse_rotation(record: dict[str, Any]) -> Rotation:
    try:
        types = tuple(
            ShiftType(
                str(item["name"]),
                time.fromisoformat(str(item["start"])),
                time.fromisoformat(str(item["end"])),
            )
            for item in _json_value(record["types"])
        )
        cycle = tuple(None if item is None else int(item) for item in _json_value(record["cycle"]))
        return Rotation(
            types=types,
            cycle=cycle,
            anchor=date.fromisoformat(str(record["anchor_date"])),
            timezone=str(record["timezone"]),
        )
    except (KeyError, TypeError, ValueError) as error:
        raise StoreError("The stored rotation is unreadable.") from error


def _schedule_record() -> dict[str, Any] | None:
    records = _records("schedule", {"filter": f"user_id='{USER_ID}'"})
    return records[0] if records else None


def load_schedule() -> StoredSchedule | None:
    record = _schedule_record()
    if record is None:
        return None
    return StoredSchedule(_parse_rotation(record), str(record["ics_token"]))


def save_schedule(rotation: Rotation) -> StoredSchedule:
    existing = _schedule_record()
    token = str(existing["ics_token"]) if existing else secrets.token_urlsafe(24)
    body = {
        "user_id": USER_ID,
        "anchor_date": rotation.anchor.isoformat(),
        "timezone": rotation.timezone,
        "types": [
            {
                "name": shift.name,
                "start": shift.start.strftime("%H:%M"),
                "end": shift.end.strftime("%H:%M"),
            }
            for shift in rotation.types
        ],
        "cycle": list(rotation.cycle),
        "ics_token": token,
        "updated_at": datetime.now(UTC).isoformat(timespec="seconds"),
    }
    if existing:
        _call("PATCH", f"/api/collections/schedule/records/{existing['id']}", body=body)
    else:
        _call("POST", "/api/collections/schedule/records", body=body)
    return StoredSchedule(rotation, token)


def rotate_token() -> str:
    existing = _schedule_record()
    if existing is None:
        raise StoreError("There is no rotation to share yet.")
    token = secrets.token_urlsafe(24)
    _call(
        "PATCH",
        f"/api/collections/schedule/records/{existing['id']}",
        body={"ics_token": token, "updated_at": datetime.now(UTC).isoformat(timespec="seconds")},
    )
    return token


def delete_schedule() -> None:
    for record in _records("schedule", {"filter": f"user_id='{USER_ID}'"}):
        _call("DELETE", f"/api/collections/schedule/records/{record['id']}")
    for record in _records("day_override", {"filter": f"user_id='{USER_ID}'"}):
        _call("DELETE", f"/api/collections/day_override/records/{record['id']}")


def _override_filter(start: date, end: date) -> str:
    return f"user_id='{USER_ID}' && date>='{start.isoformat()}' && date<='{end.isoformat()}'"


def overrides_for(start: date, end: date) -> dict[date, Override]:
    overrides: dict[date, Override] = {}
    for record in _records("day_override", {"filter": _override_filter(start, end)}):
        try:
            day = date.fromisoformat(str(record["date"]))
            kind = str(record["kind"])
            start_value = record.get("start") or None
            end_value = record.get("end_time") or None
            overrides[day] = Override(
                kind="off" if kind == "off" else "shift",
                label=str(record.get("label") or ""),
                start=time.fromisoformat(str(start_value)) if start_value else None,
                end=time.fromisoformat(str(end_value)) if end_value else None,
            )
        except ValueError as error:
            raise StoreError("A stored day override is unreadable.") from error
    return overrides


def _override_record(day: date) -> dict[str, Any] | None:
    records = _records(
        "day_override", {"filter": f"user_id='{USER_ID}' && date='{day.isoformat()}'"}
    )
    return records[0] if records else None


def set_override(day: date, override: Override) -> None:
    existing = _override_record(day)
    body = {
        "user_id": USER_ID,
        "date": day.isoformat(),
        "kind": override.kind,
        "label": override.label,
        "start": override.start.strftime("%H:%M") if override.start else "",
        "end_time": override.end.strftime("%H:%M") if override.end else "",
    }
    if existing:
        _call("PATCH", f"/api/collections/day_override/records/{existing['id']}", body=body)
    else:
        _call("POST", "/api/collections/day_override/records", body=body)


def clear_override(day: date) -> None:
    existing = _override_record(day)
    if existing:
        _call("DELETE", f"/api/collections/day_override/records/{existing['id']}")

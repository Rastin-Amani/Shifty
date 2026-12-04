"""HTTP routes: pages, HTMX partials, day overrides, and the calendar feed."""

from __future__ import annotations

import json
import secrets
from datetime import UTC, date, datetime, time, timedelta
from typing import Any
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from fastapi import APIRouter, Form, HTTPException, Request
from fastapi.responses import HTMLResponse, RedirectResponse, Response

from app import store
from app.ics import calendar as build_calendar
from app.schedule import (
    MAX_CYCLE,
    PRESETS,
    Override,
    Rotation,
    ScheduleError,
    ShiftType,
    current,
    make_type,
    month_grid,
    month_stats,
    next_shift,
    parse_date,
    parse_month,
    work_for,
)
from app.templates import SHIFT_COLORS, month_iso, month_label, shift_color, templates

router = APIRouter()

MAX_TYPES = len(SHIFT_COLORS)

_TOASTS = {
    "saved": ("Saved. The feed link is unchanged.", "success"),
    "rotated": ("New feed link created. Old links stop working.", "success"),
    "deleted": ("Rotation deleted.", "success"),
    "welcome": ("Rotation saved. Your calendar is ready.", "success"),
}


def clock() -> datetime:
    """The one time seam; tests replace it."""
    return datetime.now(UTC)


def _toast_header(request: Request) -> dict[str, str]:
    for key, (message, kind) in _TOASTS.items():
        if request.query_params.get(key):
            return {"HX-Trigger": json.dumps({"show-toast": {"message": message, "type": kind}})}
    return {}


def _error_header(message: str) -> dict[str, str]:
    return {"HX-Trigger": json.dumps({"show-toast": {"message": message, "type": "error"}})}


# ── Builder payloads ────────────────────────────────────────────────────────


def _types_payload(types: tuple[ShiftType, ...]) -> list[dict[str, str]]:
    return [
        {
            "name": shift.name,
            "start": shift.start.strftime("%H:%M"),
            "end": shift.end.strftime("%H:%M"),
        }
        for shift in types
    ]


def _builder_config(
    types: list[dict[str, Any]], cycle: list[Any], anchor: str, timezone: str
) -> dict[str, Any]:
    return {
        "types": types,
        "cycle": cycle,
        "anchor": anchor,
        "timezone": timezone,
        "colors": list(SHIFT_COLORS),
        "presets": {
            key: {
                "label": preset.label,
                "types": _types_payload(preset.types),
                "cycle": list(preset.cycle),
            }
            for key, preset in PRESETS.items()
        },
    }


def _config_from_raw(raw: str, anchor: str, timezone: str) -> dict[str, Any]:
    try:
        data = json.loads(raw or "{}")
    except ValueError:
        data = {}
    if not isinstance(data, dict):
        data = {}
    types = data.get("types")
    cycle = data.get("cycle")
    return _builder_config(
        types if isinstance(types, list) else [],
        cycle if isinstance(cycle, list) else [],
        anchor,
        timezone,
    )


def _read_rotation(anchor: str, timezone: str, raw: str) -> Rotation:
    day = parse_date(anchor)
    zone = timezone.strip()
    try:
        ZoneInfo(zone)
    except (ZoneInfoNotFoundError, ValueError) as error:
        raise ScheduleError("Unknown timezone. Use a name like Europe/Berlin.") from error

    try:
        data = json.loads(raw or "{}")
    except ValueError as error:
        raise ScheduleError("The loop could not be read. Please try again.") from error
    if not isinstance(data, dict):
        raise ScheduleError("The loop could not be read. Please try again.")

    entries = data.get("types") or []
    cycle_raw = data.get("cycle") or []
    if not isinstance(entries, list) or not isinstance(cycle_raw, list):
        raise ScheduleError("The loop could not be read. Please try again.")
    if len(entries) > MAX_TYPES:
        raise ScheduleError(f"Use at most {MAX_TYPES} shift types.")
    if len(cycle_raw) > MAX_CYCLE:
        raise ScheduleError(f"A loop can hold at most {MAX_CYCLE} days.")

    types: list[ShiftType] = []
    for entry in entries:
        if not isinstance(entry, dict):
            raise ScheduleError("A shift type is invalid.")
        types.append(
            make_type(
                str(entry.get("name", "")),
                str(entry.get("start", "")),
                str(entry.get("end", "")),
            )
        )

    if not types and cycle_raw:
        raise ScheduleError("Add at least one shift type before using a loop.")

    cycle: list[int | None] = []
    for entry in cycle_raw:
        if entry in (None, "", "off"):
            cycle.append(None)
            continue
        try:
            index = int(entry)
        except (TypeError, ValueError) as error:
            raise ScheduleError("A loop day is invalid.") from error
        if not 0 <= index < len(types):
            raise ScheduleError("A loop day points at a missing shift.")
        cycle.append(index)

    if cycle and not types:
        raise ScheduleError("Add at least one shift type before using a loop.")

    return Rotation(types=tuple(types), cycle=tuple(cycle), anchor=day, timezone=zone)


# ── View models ─────────────────────────────────────────────────────────────


def _shift_index(
    day: date, rotation: Rotation, overrides: dict[date, Override], work: Any
) -> int | None:
    if work is None:
        return None
    override = overrides.get(day)
    if override is not None or not rotation.cycle:
        return next(
            (index for index, shift in enumerate(rotation.types) if shift.name == work.label),
            None,
        )
    return rotation.cycle[(day - rotation.anchor).days % len(rotation.cycle)]


def _cell(
    day: date,
    rotation: Rotation,
    overrides: dict[date, Override],
    today: date,
    year: int | None = None,
    month: int | None = None,
) -> dict[str, Any]:
    work = work_for(day, rotation, overrides)
    return {
        "day": day,
        "work": work,
        "color": shift_color(_shift_index(day, rotation, overrides, work)),
        "in_month": year is None or (day.year == year and day.month == month),
        "is_today": day == today,
    }


def _month_context(
    rotation: Rotation,
    overrides: dict[date, Override],
    today: date,
    year: int,
    month: int,
) -> dict[str, Any]:
    weeks = [
        [_cell(day, rotation, overrides, today, year, month) for day in week]
        for week in month_grid(year, month)
    ]
    first = date(year, month, 1)
    before = first - timedelta(days=1)
    after = (first + timedelta(days=32)).replace(day=1)
    return {
        "weeks": weeks,
        "stats": month_stats(year, month, rotation, overrides),
        "types": rotation.types,
        "month_title": month_label(first),
        "month_iso": month_iso(first),
        "previous_iso": month_iso(before),
        "next_iso": month_iso(after),
    }


def _day_context(
    day: date, rotation: Rotation, overrides: dict[date, Override], now: datetime
) -> dict[str, Any]:
    work = work_for(day, rotation, overrides)
    following = None
    if work is None:
        midnight = datetime.combine(day + timedelta(days=1), time(0), tzinfo=rotation.zone)
        following = next_shift(midnight, rotation, overrides)
    index = _shift_index(day, rotation, overrides, work)
    selected: str | None = "off" if work is None else (None if index is None else str(index))
    return {
        "day": day,
        "work": work,
        "next": following,
        "selected": selected,
        "types": rotation.types,
        "is_overridden": day in overrides,
        "color": shift_color(index),
    }


def _hero(rotation: Rotation, overrides: dict[date, Override], now: datetime) -> dict[str, Any]:
    today = now.date()
    current_work = current(now, rotation, overrides)
    today_work = work_for(today, rotation, overrides)
    if current_work is not None:
        work, kind = current_work, "on"
    elif today_work is not None:
        work, kind = today_work, "later"
    else:
        work, kind = None, "empty" if not rotation.cycle and not overrides else "off"
    index = _shift_index(work.start.date(), rotation, overrides, work) if work is not None else None
    return {
        "kind": kind,
        "work": work,
        "next": next_shift(now, rotation, overrides),
        "color": shift_color(index),
    }


def _overrides_today(day: date) -> dict[date, Override]:
    return store.overrides_for(day - timedelta(days=40), day + timedelta(days=400))


def _feed_urls(request: Request, token: str) -> tuple[str, str]:
    path = f"/calendar.ics?token={token}"
    return f"{str(request.base_url).rstrip('/')}{path}", f"webcal://{request.url.netloc}{path}"


def _day_response(
    request: Request,
    rotation: Rotation,
    day: date,
    *,
    message: str | None = None,
    message_type: str = "success",
    error: str | None = None,
    refresh: bool = True,
) -> Response:
    now = clock().astimezone(rotation.zone)
    overrides = store.overrides_for(day - timedelta(days=1), day + timedelta(days=400))
    context = {"panel": _day_context(day, rotation, overrides, now), "error": error}
    events: dict[str, Any] = {}
    if refresh:
        events["refresh-month"] = {}
    if message:
        events["show-toast"] = {"message": message, "type": message_type}
    headers = {"HX-Trigger": json.dumps(events)} if events else None
    return templates.TemplateResponse(
        request=request, name="partials/_day.html", context=context, headers=headers
    )


# ── Today ───────────────────────────────────────────────────────────────────


@router.get("/", response_class=HTMLResponse)
def today_page(request: Request) -> Response:
    stored = store.load_schedule()
    if stored is None:
        return RedirectResponse("/setup", status_code=303)
    rotation = stored.rotation
    now = clock().astimezone(rotation.zone)
    today = now.date()
    overrides = _overrides_today(today)
    context: dict[str, Any] = _month_context(rotation, overrides, today, today.year, today.month)
    context.update(
        {
            "title": "Today",
            "today": today,
            "tomorrow": today + timedelta(days=1),
            "now": now,
            "rotation": rotation,
            "hero": _hero(rotation, overrides, now),
            "strip": [
                _cell(today + timedelta(days=offset), rotation, overrides, today)
                for offset in range(1, 6)
            ],
            "panel": _day_context(today, rotation, overrides, now),
            "error": None,
        }
    )
    return templates.TemplateResponse(
        request=request, name="pages/today.html", context=context, headers=_toast_header(request)
    )


@router.get("/month", response_class=HTMLResponse)
def month_partial(request: Request, m: str = "") -> Response:
    stored = store.load_schedule()
    if stored is None:
        raise HTTPException(status_code=404)
    rotation = stored.rotation
    today = clock().astimezone(rotation.zone).date()
    try:
        year, month = parse_month(m) if m else (today.year, today.month)
    except ScheduleError:
        year, month = today.year, today.month
    weeks = month_grid(year, month)
    overrides = store.overrides_for(
        weeks[0][0] - timedelta(days=1), weeks[-1][-1] + timedelta(days=1)
    )
    return templates.TemplateResponse(
        request=request,
        name="partials/_month.html",
        context=_month_context(rotation, overrides, today, year, month),
    )


@router.get("/day", response_class=HTMLResponse)
def day_partial(request: Request, date: str = "") -> Response:
    stored = store.load_schedule()
    if stored is None:
        raise HTTPException(status_code=404)
    try:
        day = parse_date(date)
    except ScheduleError as error:
        raise HTTPException(status_code=400, detail=str(error)) from error
    rotation = stored.rotation
    now = clock().astimezone(rotation.zone)
    overrides = store.overrides_for(day - timedelta(days=1), day + timedelta(days=400))
    context = {"panel": _day_context(day, rotation, overrides, now), "error": None}
    return templates.TemplateResponse(request=request, name="partials/_day.html", context=context)


@router.post("/day/{day}", response_class=HTMLResponse)
def day_override(request: Request, day: str, type_value: str = Form("", alias="type")) -> Response:
    stored = store.load_schedule()
    if stored is None:
        raise HTTPException(status_code=404)
    rotation = stored.rotation
    try:
        target = parse_date(day)
    except ScheduleError as error:
        raise HTTPException(status_code=400, detail=str(error)) from error
    today = clock().astimezone(rotation.zone).date()
    if abs((target - today).days) > 3 * 365:
        return _day_response(request, rotation, target, refresh=False)

    if type_value == "off":
        store.set_override(target, Override(kind="off"))
        return _day_response(request, rotation, target, message="Marked off.")

    try:
        index = int(type_value)
    except ValueError as error:
        raise HTTPException(status_code=400, detail="Choose a shift or Off.") from error
    if not 0 <= index < len(rotation.types):
        message = "That shift does not exist any more."
        return _day_response(
            request,
            rotation,
            target,
            error=message,
            message=message,
            message_type="error",
            refresh=False,
        )
    shift = rotation.types[index]
    store.set_override(
        target,
        Override(kind="shift", label=shift.name, start=shift.start, end=shift.end),
    )
    return _day_response(request, rotation, target, message=f"{shift.name} added.")


@router.post("/day/{day}/clear", response_class=HTMLResponse)
def day_clear(request: Request, day: str) -> Response:
    stored = store.load_schedule()
    if stored is None:
        raise HTTPException(status_code=404)
    rotation = stored.rotation
    try:
        target = parse_date(day)
    except ScheduleError as error:
        raise HTTPException(status_code=400, detail=str(error)) from error
    today = clock().astimezone(rotation.zone).date()
    if abs((target - today).days) <= 3 * 365:
        store.clear_override(target)
    return _day_response(request, rotation, target, message="Back on the loop.")


# ── Setup ───────────────────────────────────────────────────────────────────


def _setup_page(request: Request, context: dict[str, Any]) -> Response:
    context.setdefault("action", "/setup")
    context.setdefault("submit_label", "Save rotation")
    return templates.TemplateResponse(
        request=request,
        name="pages/setup.html",
        context=context,
        headers=_toast_header(request),
    )


def _settings_context(
    request: Request, rotation: Rotation, token: str, error: str | None = None
) -> dict[str, Any]:
    feed_url, webcal_url = _feed_urls(request, token)
    return {
        "title": "Settings",
        "action": "/settings",
        "submit_label": "Save changes",
        "config": _builder_config(
            _types_payload(rotation.types),
            list(rotation.cycle),
            rotation.anchor.isoformat(),
            rotation.timezone,
        ),
        "error": error,
        "feed_url": feed_url,
        "webcal_url": webcal_url,
    }


@router.get("/setup", response_class=HTMLResponse)
def setup_page(request: Request, preset: str = "") -> Response:
    if store.load_schedule() is not None:
        return RedirectResponse("/", status_code=303)
    chosen = PRESETS.get(preset, PRESETS["3on2off"])
    today = clock().date()
    config = _builder_config(
        _types_payload(chosen.types), list(chosen.cycle), today.isoformat(), ""
    )
    return _setup_page(
        request,
        {"title": "Set up", "config": config, "error": None},
    )


@router.post("/setup", response_class=HTMLResponse)
def setup_save(
    request: Request,
    anchor: str = Form(""),
    timezone: str = Form(""),
    builder: str = Form(""),
) -> Response:
    if store.load_schedule() is not None:
        return RedirectResponse("/", status_code=303)
    try:
        rotation = _read_rotation(anchor, timezone, builder)
    except ScheduleError as error:
        return templates.TemplateResponse(
            request=request,
            name="pages/setup.html",
            context={
                "title": "Set up",
                "action": "/setup",
                "submit_label": "Save rotation",
                "config": _config_from_raw(builder, anchor, timezone),
                "error": str(error),
            },
            headers=_error_header(str(error)),
        )
    store.save_schedule(rotation)
    return RedirectResponse("/?welcome=1", status_code=303)


# ── Settings ────────────────────────────────────────────────────────────────


@router.get("/settings", response_class=HTMLResponse)
def settings_page(request: Request) -> Response:
    stored = store.load_schedule()
    if stored is None:
        return RedirectResponse("/setup", status_code=303)
    return templates.TemplateResponse(
        request=request,
        name="pages/settings.html",
        context=_settings_context(request, stored.rotation, stored.token),
        headers=_toast_header(request),
    )


@router.post("/settings", response_class=HTMLResponse)
def settings_save(
    request: Request,
    anchor: str = Form(""),
    timezone: str = Form(""),
    builder: str = Form(""),
) -> Response:
    stored = store.load_schedule()
    if stored is None:
        return RedirectResponse("/setup", status_code=303)
    try:
        rotation = _read_rotation(anchor, timezone, builder)
    except ScheduleError as error:
        return templates.TemplateResponse(
            request=request,
            name="pages/settings.html",
            context={
                **_settings_context(request, stored.rotation, stored.token, str(error)),
                "config": _config_from_raw(builder, anchor, timezone),
            },
            headers=_error_header(str(error)),
        )
    store.save_schedule(rotation)
    return RedirectResponse("/settings?saved=1#calendar", status_code=303)


@router.post("/settings/token", response_class=HTMLResponse)
def settings_rotate(request: Request) -> Response:
    if store.load_schedule() is None:
        return RedirectResponse("/setup", status_code=303)
    store.rotate_token()
    return RedirectResponse("/settings?rotated=1#calendar", status_code=303)


@router.post("/settings/delete", response_class=HTMLResponse)
def settings_delete(request: Request) -> Response:
    store.delete_schedule()
    return RedirectResponse("/setup?deleted=1", status_code=303)


# ── Calendar feed ───────────────────────────────────────────────────────────


@router.get("/calendar.ics")
def calendar_feed(request: Request, token: str = "", download: str = "") -> Response:
    stored = store.load_schedule()
    if stored is None or not token:
        raise HTTPException(status_code=404)
    try:
        valid = secrets.compare_digest(stored.token, token)
    except TypeError as error:
        raise HTTPException(status_code=404) from error
    if not valid:
        raise HTTPException(status_code=404)

    rotation = stored.rotation
    now = clock().astimezone(rotation.zone)
    overrides = store.overrides_for(
        now.date() - timedelta(days=32), now.date() + timedelta(days=365)
    )
    headers = {"Cache-Control": "private, max-age=900"}
    if download:
        headers["Content-Disposition"] = 'attachment; filename="shifty.ics"'
    return Response(
        build_calendar(rotation, overrides, now),
        media_type="text/calendar",
        headers=headers,
    )

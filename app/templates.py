"""Jinja environment, filters and asset cache-busting."""

import os
import time
from datetime import date, datetime
from pathlib import Path

from fastapi.templating import Jinja2Templates

from app.config import settings

SHIFT_COLORS = ("#f59e0b", "#0ea5e9", "#6366f1", "#f43f5e", "#10b981", "#8b5cf6")


def shift_color(index: int | None) -> str | None:
    if index is None:
        return None
    return SHIFT_COLORS[index % len(SHIFT_COLORS)]


def day_label(value: date) -> str:
    return f"{value:%a} {value.day} {value:%b}"


def month_label(value: date) -> str:
    return f"{value:%B %Y}"


def month_iso(value: date) -> str:
    return f"{value:%Y-%m}"


def weekday_label(value: date) -> str:
    return f"{value:%A}".upper()


def clock_label(value: datetime) -> str:
    return f"{value:%H:%M}"


def hours_label(value: float) -> str:
    return f"{value:g} h"


def until_label(moment: datetime, now: datetime) -> str:
    seconds = (moment - now).total_seconds()
    if seconds <= 0:
        return "now"
    minutes = round(seconds / 60)
    if minutes < 60:
        return f"in {minutes} m"
    hours, minutes = divmod(minutes, 60)
    if hours < 24:
        tail = f" {minutes} m" if minutes and hours < 4 else ""
        return f"in {hours} h{tail}"
    days, hours = divmod(hours, 24)
    return f"in {days} d" + (f" {hours} h" if hours else "")


BASE_DIR = Path(__file__).resolve().parent
STATIC_DIR = BASE_DIR / "static"

_asset_cache: tuple[float, str] = (0.0, "")


def _hx_partial(request) -> dict[str, bool]:
    """HTMX requests render only the page block, not the application shell."""
    return {"partial": request.headers.get("HX-Request") == "true"}


templates = Jinja2Templates(
    directory=os.fspath(BASE_DIR / "templates"),
    context_processors=[_hx_partial],
)
templates.env.globals["app_name"] = settings.app_name
templates.env.globals["app_version"] = settings.app_version
templates.env.globals["app_env"] = settings.env
templates.env.filters["day_label"] = day_label
templates.env.filters["month_label"] = month_label
templates.env.filters["month_iso"] = month_iso
templates.env.filters["weekday_label"] = weekday_label
templates.env.filters["clock"] = clock_label
templates.env.filters["hours"] = hours_label
templates.env.filters["until"] = until_label
templates.env.filters["color"] = shift_color


def asset_version() -> str:
    """Cache key that changes whenever the built CSS/JS changes."""
    global _asset_cache
    now = time.monotonic()
    if now - _asset_cache[0] < 10.0:
        return _asset_cache[1]
    newest = max(
        (p.stat().st_mtime for p in STATIC_DIR.glob("app.*") if p.suffix in {".css", ".js"}),
        default=0.0,
    )
    _asset_cache = (now, f"{settings.app_version}-{int(newest)}")
    return _asset_cache[1]


templates.env.globals["asset_version"] = asset_version


def warm_templates() -> int:
    """Compile every template at boot instead of on the first request."""
    templates.env.auto_reload = not settings.is_prod
    count = 0
    for path in (BASE_DIR / "templates").rglob("*.html"):
        templates.env.get_template(str(path.relative_to(BASE_DIR / "templates")))
        count += 1
    return count

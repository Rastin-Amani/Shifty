"""Jinja environment, filters and asset cache-busting."""

import os
import time
from pathlib import Path

from fastapi.templating import Jinja2Templates

from app.config import settings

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

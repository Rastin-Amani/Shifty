"""FastAPI application factory."""

import html
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.responses import HTMLResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from starlette.middleware.gzip import GZipMiddleware
from starlette.responses import Response
from starlette.types import Scope

from app.config import settings
from app.routes import pages
from app.store import StoreError
from app.templates import warm_templates

STATIC_DIR = Path(__file__).resolve().parent / "static"


class CachedStaticFiles(StaticFiles):
    """StaticFiles with immutable caching for versioned asset URLs."""

    async def get_response(self, path: str, scope: Scope) -> Response:
        response = await super().get_response(path, scope)
        if response.status_code == 200:
            versioned = b"v=" in scope.get("query_string", b"")
            response.headers["Cache-Control"] = (
                "public, max-age=31536000, immutable" if versioned else "public, max-age=86400"
            )
        return response


@asynccontextmanager
async def lifespan(_app: FastAPI):
    warm_templates()
    yield


app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    docs_url=None if settings.is_prod else "/docs",
    redoc_url=None,
    openapi_url=None if settings.is_prod else "/openapi.json",
    lifespan=lifespan,
)

app.mount("/static", CachedStaticFiles(directory=STATIC_DIR), name="static")
app.add_middleware(GZipMiddleware, minimum_size=1024)

app.include_router(pages.router)


@app.middleware("http")
async def security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
    response.headers.setdefault("X-Frame-Options", "DENY")
    return response


@app.exception_handler(StoreError)
async def store_error(request: Request, exc: StoreError) -> HTMLResponse:
    """A store outage is a page, not a stack trace."""
    message = html.escape(str(exc))
    return HTMLResponse(
        '<!doctype html><html lang="en"><head><meta charset="utf-8">'
        '<meta name="viewport" content="width=device-width, initial-scale=1">'
        "<title>Schedule database · Shifty</title>"
        '<link rel="stylesheet" href="/static/app.css"></head>'
        '<body class="font-sans"><main style="max-width:34rem;margin:4rem auto;padding:0 1.5rem">'
        '<p style="font-size:.7rem;letter-spacing:.14em;text-transform:uppercase;opacity:.6">'
        "Schedule database</p>"
        '<h1 style="font-size:2rem;line-height:1.15;margin:.75rem 0 0">'
        "Can't reach your rotation.</h1>"
        f'<p style="margin-top:1rem;line-height:1.7">{message}</p>'
        '<p style="margin-top:1rem;font-size:.8rem;opacity:.6">'
        "Check POCKETBASE_URL and the credentials in .env.</p>"
        "</main></body></html>",
        status_code=503,
    )


@app.get("/health", include_in_schema=False)
def health():
    return JSONResponse(
        {
            "status": "ok",
            "app": settings.app_name,
            "version": settings.app_version,
            "env": settings.env,
        }
    )

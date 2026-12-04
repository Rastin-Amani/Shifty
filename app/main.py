"""FastAPI application factory."""

from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from starlette.middleware.gzip import GZipMiddleware
from starlette.responses import Response
from starlette.types import Scope

from app.config import settings
from app.routes import pages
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

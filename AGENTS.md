# Shifty: Agent Instructions

## Commands

```bash
# Setup
uv sync
npm install
npm run build

# Dev (two terminals)
uv run uvicorn app.main:app --reload --port 8000
npm run dev                    # Vite rebuilds app.css/app.js on change

# Checks
uv run pytest
uv run ruff check .
uv run ruff format --check .
uv run mypy app
make check                     # same checks, if make is installed
```

## Stack

- **Backend**: FastAPI, Jinja2, pydantic-settings, Python 3.14
- **Frontend**: HTMX 2, Alpine.js 3, Tailwind CSS 4, daisyUI 5
- **Assets**: Vite 8; `app/static/main.js` is the input, `app/static/app.js` and
  `app/static/app.css` are build artifacts

## Version pins

`fastapi==0.142.2`, `starlette==1.7.0`, and `opentelemetry-api==1.45.0` are pinned together.
FastAPI 0.165/starlette 1.10 raised `TypeError` on every request in EzDistro; opentelemetry-api
1.46 changes `_logs.get_logger` and breaks FastAPI 0.142.2's telemetry wrapper the same way. Bump
them together and run `uv run pytest` before keeping a new set.

## Architecture

- `app/main.py` owns app construction, middleware, static mounting, and `/health`.
- `app/routes/` owns HTTP handling. Keep business logic in services when one appears.
- `app/templates.py` owns the Jinja environment, globals, and `asset_version()`.
- `app/templates/base.html` owns the persistent shell and the HTMX partial branch.
- Pages extend `base.html` and fill the `page` block.

## Frontend contract

- Server renders HTML. HTMX requests return the `page` block only; the server decides this from
  `HX-Request` in `templates.py`.
- Keep navigation inside the shell: `hx-boost` targets `#page-content`.
- Alpine holds transient UI state only (`$store.ui`: theme, modal helpers, toast helper).
- Use daisyUI components and Tailwind utilities. Do not add custom component CSS.
- Flat design: no `shadow-*` or `drop-shadow-*`.
- Use `show-toast`, `closeModal`, and `delayed-redirect` events for server-to-UI feedback.
- Every meaningful async interaction needs loading, error, and empty states.

## Database

No data layer is wired yet. Add PocketBase or another store only when the first real feature
needs it; keep data access behind repositories/services.

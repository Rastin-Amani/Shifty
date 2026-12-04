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

- `app/main.py` owns app construction, middleware, static mounting, `/health`, and the store
  outage page.
- `app/routes/` owns HTTP handling. Keep business logic in services when one appears.
- `app/schedule.py` is the pure resolver: shift types, loop + anchor, overrides, month grid,
  stats, validation and presets. No I/O, no framework imports.
- `app/store.py` owns every PocketBase call. `app/ics.py` builds the feed from the resolver.
- `app/templates.py` owns the Jinja environment, globals, filters, and `asset_version()`.
- `app/templates/base.html` owns the persistent shell and the HTMX partial branch.
- Pages extend `base.html` and fill the `page` block.
- Time enters through the `clock()` seam in `app/routes/pages.py`; tests replace it.

## Frontend contract

- Server renders HTML. HTMX requests return the `page` block only; the server decides this from
  `HX-Request` in `templates.py`.
- Keep navigation inside the shell: `hx-boost` targets `#page-content`.
- Alpine holds transient UI state only (`$store.ui`: theme, modal helpers, toast helper).
- Use daisyUI components and Tailwind utilities. Do not add custom component CSS.
- Flat design: no `shadow-*` or `drop-shadow-*`.
- Themes `light` and `dark` live in `app/static/main.css` (warm paper, one cyan accent). Shift
  colours come from `--shift` plus a `color-mix` tint class; never use `dark:` variants for them,
  because the app switches with `data-theme`.
- Use `show-toast`, `closeModal`, and `delayed-redirect` events for server-to-UI feedback.
- Every meaningful async interaction needs loading, error, and empty states.

## Database

PocketBase, reached only through `app/store.py` with stdlib `urllib` and a cached superuser
token (`POCKETBASE_URL`, `POCKETBASE_IDENTITY`, `POCKETBASE_PASSWORD` in `.env`). Collections
are locked to superusers, so the public API returns 403; never loosen their rules to make a
query work.

- `schedule`: one record per user — `user_id` (unique), `anchor_date`, `timezone`, `types` and
  `cycle` (JSON), `ics_token`, `updated_at`.
- `day_override`: one record per date — `user_id` + `date` (unique together), `kind`, `label`,
  `start`, `end_time`.

`user_id` is `"local"` in v1 but exists on every row so auth needs no schema change. Tests
replace the store functions with the in-memory fake in `tests/conftest.py`; tests never touch
the network.

Cloudflare fronts the instance and blocks the default `Python-urllib` User-Agent with a 403
(error 1010), so `store._call` sends `Shifty/0.1.0` instead. Keep that header.

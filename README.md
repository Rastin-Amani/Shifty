# Shifty

Answers "what am I working on `<date>`?" for any repeating shift loop, and publishes the same
schedule as one `.ics` feed for Google, Apple and Outlook calendars.

FastAPI + Jinja2 + HTMX + Alpine.js + Tailwind CSS 4 + daisyUI 5, built with Vite.

## Setup

```bash
uv sync
npm install
npm run build
cp .env.example .env   # then fill in the PocketBase URL and credentials
uv run uvicorn app.main:app --reload --port 8000
```

The app is at <http://127.0.0.1:8000>. API docs are available at `/docs` outside production,
though there is no JSON API to speak of.

## How it works: loop + anchor + overrides

- **Shift types** are named start/end pairs. An end earlier than the start runs overnight and
  belongs to the day it starts (22:00–06:00 on the 12th is the 12th's shift).
- **The rotation** is a list of types plus a **cycle** — one entry per loop day, either an index
  into the types or `None` for a day off — and an **anchor date**, which is Day 1 of the loop.
  Resolution is one modulo, so any loop length works and nothing is materialised.
- **An override** is stored per date: a day off, or a shift snapshot with its own label and
  times. Overrides win over the loop and never change when the types are edited.
- A schedule with an empty cycle runs in **dates-only mode**: nothing repeats, days are added
  from the day panel.

`app/schedule.py` is the single source of truth for resolution; the month grid, the day answer,
the stats line and the calendar feed all call it.

## Calendar feed

`/calendar.ics?token=…` returns `text/calendar` with `today - 31 days … today + 365 days`,
built from the resolver on each request. Off days are omitted.

- **Apple Calendar**: open the `webcal://…` link from Settings, or subscribe to the feed URL.
- **Google Calendar**: Other calendars → + → From this URL → paste the feed URL.
- **Outlook**: Add calendar → Subscribe from web → paste the feed URL.
- **Rotate link** in Settings invalidates the old URL. `?download=1` downloads the file instead.

The token is compared with `secrets.compare_digest`; missing or wrong tokens return 404.

## Storage

PocketBase, through stdlib `urllib` (no extra dependency). Collections are **locked to
superusers**: the app authenticates server-side, so the public API returns 403.

| Collection     | Fields                                                                                            |
| -------------- | ------------------------------------------------------------------------------------------------- |
| `schedule`     | `user_id` (unique), `anchor_date`, `timezone`, `types`, `cycle` (JSON), `ics_token`, `updated_at` |
| `day_override` | `user_id` + `date` (unique together), `kind`, `label`, `start`, `end_time`                        |

`user_id` is always `"local"` in v1; it is on every row so auth can be added without a schema
migration. `app/store.py` owns every call: `load_schedule`, `save_schedule`, `overrides_for`,
`set_override`, `clear_override`, `rotate_token`, `delete_schedule`.

Tests never touch the network: `tests/conftest.py` swaps those functions for an in-memory fake.

## Development

```bash
# Web app
uv run uvicorn app.main:app --reload --port 8000

# Asset watcher (second terminal)
npm run dev
```

## Checks

```bash
uv run pytest
uv run ruff check .
uv run ruff format --check .
uv run mypy app
npm run build
```

`make check` runs lint, typecheck, and tests where `make` is installed. The direct commands work
without it.

## Structure

```text
app/
├── main.py              FastAPI app, middleware, store error page, static files, health
├── config.py            pydantic-settings (reads .env)
├── schedule.py          pure resolver, validation, presets, month grid and stats
├── store.py             PocketBase repository (stdlib urllib + superuser token)
├── ics.py               RFC 5545 feed builder
├── templates.py         Jinja environment, filters, asset versioning, template warm-up
├── routes/              HTTP endpoints (pages, HTMX partials, overrides, feed)
├── templates/
│   ├── base.html        application shell + partial branch
│   ├── pages/           today, setup, settings
│   └── partials/        month grid, day panel, builder, legend
└── static/
    ├── main.css         Tailwind + daisyUI theme source
    ├── main.js          HTMX + Alpine entry point
    ├── app.css          build artifact (ignored)
    └── app.js           build artifact (ignored)
tests/
```

## Response model

Normal requests render the full document in `base.html`. HTMX requests render only the `page`
block, and the body swaps it into `#page-content`. The sidebar, header, toasts, and Alpine store
stay alive across navigation.

## Configuration

| Variable              | Purpose                                        |
| --------------------- | ---------------------------------------------- |
| `ENV`                 | `production` hides `/docs` and `/openapi.json` |
| `POCKETBASE_URL`      | Base URL of the PocketBase instance            |
| `POCKETBASE_IDENTITY` | Superuser email                                |
| `POCKETBASE_PASSWORD` | Superuser password (never commit `.env`)       |

## Theme

One warm-paper theme pair named `light` and `dark` lives in `app/static/main.css`: stone canvas,
white surfaces, one cyan accent, hairlines instead of shadows. Shift colours come from a fixed
six-colour palette applied as a tint plus a dot, so labels keep their contrast in both themes.

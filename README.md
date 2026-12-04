# Shifty

FastAPI + Jinja2 + HTMX + Alpine.js + Tailwind CSS 4 + daisyUI 5, built with Vite.

## Setup

```bash
uv sync
npm install
npm run build
```

## Development

```bash
# Web app
uv run uvicorn app.main:app --reload --port 8000

# Asset watcher (second terminal)
npm run dev
```

The app is at <http://127.0.0.1:8000>. API docs are available at `/docs` outside production.

## Checks

```bash
uv run pytest
uv run ruff check .
uv run ruff format --check .
uv run mypy app
```

`make check` runs lint, typecheck, and tests. The direct commands work without `make`.

## Structure

```text
app/
├── main.py              FastAPI app, middleware, static files, health
├── config.py            pydantic-settings (reads .env)
├── templates.py         Jinja environment, asset versioning, template warm-up
├── routes/              HTTP endpoints
├── templates/
│   ├── base.html        application shell + partial branch
│   └── pages/           one template per page
└── static/
    ├── main.css         Tailwind + daisyUI source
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

Copy `.env.example` to `.env` when you need overrides. `ENV=production` disables `/docs` and
`/openapi.json`.

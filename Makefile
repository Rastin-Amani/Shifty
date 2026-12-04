PY := .venv/bin/python

.PHONY: install build dev web test lint format typecheck check

install:
	uv sync
	npm install

build:
	npm run build

dev:
	npm run dev

web:
	$(PY) -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000

test:
	$(PY) -m pytest

lint:
	.venv/bin/ruff check .
	.venv/bin/ruff format --check .

format:
	.venv/bin/ruff format .

typecheck:
	$(PY) -m mypy app

check: lint typecheck test

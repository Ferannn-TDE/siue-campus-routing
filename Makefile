PYTHON ?= python3
VENV := .venv
PY := $(VENV)/bin/python

.PHONY: install dev backend frontend test e2e e2e-prod lint experiment clean

## install: create .venv, install backend and frontend dependencies
install:
	$(PYTHON) -m venv $(VENV)
	$(PY) -m pip install -q -r backend/requirements-dev.txt
	cd frontend && npm ci

## dev: run backend (:8000) and frontend (:3000) together; Ctrl+C stops both
dev:
	@trap 'kill 0' EXIT; $(MAKE) --no-print-directory backend & $(MAKE) --no-print-directory frontend & wait

backend:
	cd backend && ../$(PY) -m uvicorn main:app --reload --port 8000

frontend:
	cd frontend && npm run dev

## test: backend (pytest) and frontend (Vitest) tests
test:
	$(PY) -m pytest
	cd frontend && npm test

## e2e: browser checks at 375px in your installed Chrome (needs `make dev` running)
e2e:
	cd frontend && npm run test:e2e

## e2e-prod: the same checks against a production build on :3001 (builds first; starts the backend if it isn't running)
e2e-prod:
	cd frontend && E2E_PROD=1 npm run test:e2e

## lint: ruff + ESLint
lint:
	$(VENV)/bin/ruff check backend
	$(VENV)/bin/ruff format --check backend
	cd frontend && npm run lint

## experiment: rerun the benchmark and rewrite docs/results/
experiment:
	$(PY) backend/run_experiment.py

clean:
	rm -rf $(VENV) frontend/node_modules frontend/.next frontend/.next-e2e .pytest_cache

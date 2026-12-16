# Shop

[![CI](https://github.com/bangdcce/shop/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/bangdcce/shop/actions/workflows/ci.yml)

An e-commerce web app: FastAPI (Python) backend, React + TypeScript frontend, tests with pytest and Playwright.

## Live

- **Web:** https://shop-delta-ruddy-86.vercel.app (Vercel, built from `main`, root `frontend/`)
- API: https://shop-api-0i0n.onrender.com · docs: https://shop-api-0i0n.onrender.com/docs · health: https://shop-api-0i0n.onrender.com/health
- Hosting: **Render** (free web service) + **Neon** (PostgreSQL 17, Singapore).
- Free plan: the API sleeps after 15 minutes without requests, so **the first request can take about 1 minute**.
- Secrets (`DATABASE_URL`, `SECRET_KEY`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`) live only in Render's Environment settings, never in this repo. See `backend/.env.example` for the names.

## Run the API

```powershell
cd backend
uv sync
uv run uvicorn app.main:app --reload --port 8000
```

Docs page: http://127.0.0.1:8000/docs

## Run the tests

```powershell
cd backend
uv run pytest -q
cd ../e2e
npx playwright test
```

## CI (GitHub Actions)

- On every push to `main` / `feature/*` and every pull request, `.github/workflows/ci.yml` starts a clean Ubuntu machine with a PostgreSQL 17 service, runs `uv sync`, then **ruff** (lint) and **pytest** (43 tests). Only fake secrets are used there.
- A second job, **`e2e`**, runs after `test` is green (`needs: test`) on its own clean machine: PostgreSQL 17 service, `uv sync`, `npm ci` in `frontend/` and `e2e/`, Chromium via `npx playwright install --with-deps chromium`, then the 13 Playwright tests against FastAPI :8001 + Vite :5174. `TEST_DATABASE_URL` comes from the job's `env:` (there is no `backend/.env` in CI).
- When `e2e` fails, the run page has an artifact **`playwright-report`** (HTML report + traces). Download it and open a trace with `npx playwright show-trace <path>/trace.zip`.
- `main` is protected by a ruleset: changes come only through a pull request, and the `test` and `e2e` checks must be green before merge.
- **CD (OPS-5):** a merge into `main` runs `test` → `e2e` → `deploy` → `smoke`. `deploy` POSTs the Render deploy hook (its URL is the GitHub secret `RENDER_DEPLOY_HOOK_URL`; Render Auto-Deploy is Off). `smoke` waits (max 40 × 15 s) until `/health` reports the merged commit, then runs 2 read-only Playwright tests against production (`e2e/playwright.smoke.config.ts`, tests in `e2e/smoke/`). On pull requests `deploy` and `smoke` are skipped.
- The frontend is built and deployed by Vercel on its own when `main` changes. To see which commit the API runs: `curl.exe -s https://shop-api-0i0n.onrender.com/health` → `"commit": "<40-char SHA>"` (`"local"` on your machine).
- Run the smoke tests yourself (read-only, safe against production): in `e2e/`, `$env:WEB_URL = "https://shop-delta-ruddy-86.vercel.app"; npx playwright test --config=playwright.smoke.config.ts`, then `Remove-Item Env:WEB_URL`.
- Run the same checks locally before you push:

```powershell
cd backend
uv run ruff check .
uv run pytest -q
```

## Run with Docker

- Build

```powershell
cd backend
docker build -t shop-api .
```

- Run

```powershell
docker run --rm -p 127.0.0.1:8003:8000 --env-file .env.docker shop-api
```

Then open http://127.0.0.1:8003/health.

- `.env.docker` is a copy of `.env` with one change: the database host is `host.docker.internal` instead of `127.0.0.1`. Inside the container `127.0.0.1` is the container itself, so `host.docker.internal` is how it reaches PostgreSQL on Windows.
- `.env.docker` is git-ignored and never copied into the image (`.dockerignore`): config and secrets go in at run time, so the same image runs anywhere.
- The image is based on `python:3.14-slim`, runs as the non-root user `app`, and is about 515 MB.

## Folders

```
backend/
  app/
    main.py        builds the app, plugs in the routers
    routes/        one file per area (products.py, auth.py, orders.py ...): HTTP only
    (more folders come with the tickets: models, services, domain, db)
  tests/           one test file per area
docs/              architecture.md (why the code is organised this way), decisions.md
```

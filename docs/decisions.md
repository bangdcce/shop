# Decisions (ADR-lite)

One line per decision the team makes: date, decision, why.

| Date | Decision | Why |
| --- | --- | --- |
| 20/11/2026 | FastAPI + uv for the backend | the stack the team knows; fast tests with TestClient |
| 20/11/2026 | PostgreSQL from day one (SQLModel + psycopg, Alembic) | same database in dev, test and production; migrations instead of manual changes |
| 20/11/2026 | Hosting: Neon (DB) + Render (API) + Vercel (web) | free tiers; Render free Postgres expires after 30 days, Neon does not |
| 20/11/2026 | Layered architecture (routes / services / models+db), one-way dependencies; move to feature folders at ~4-5 areas | simplest structure that keeps HTTP, business rules and data apart; see docs/architecture.md |
| 25/11/2026 | Hypothesis (property-based test) for the product filter | the machine generates 60 random data sets and compares the API with a simple Python rule; it caught a mutation (`stock >= 0`) that example tests missed |
| 29/11/2026 | Deployed: Render (API, Python 3.14, `uv sync --frozen --no-dev`) + Neon (PostgreSQL 17, Singapore); migrations run from a developer machine | Render free has no pre-deploy command; Neon free does not expire |
| 29/11/2026 | Frontend: Vite + React + TypeScript in `frontend/`; CORS allow-list from `CORS_ORIGINS` (comma list), never `*`; `price` kept as string | browser blocks other origins unless the API allows them; Decimal as string keeps `12.50` exact |
| 06/12/2026 | Web on Vercel (root `frontend`, `VITE_API_URL` = Render URL, no trailing `/`); `frontend/vercel.json` rewrites every path to `/index.html`; Render `CORS_ORIGINS` = `http://localhost:5173,https://shop-delta-ruddy-86.vercel.app` (no trailing `/`), then Manual Deploy | a SPA has one HTML file, so F5 / QR links on `/products/2` 404 without the rewrite; browsers send Origin without `/`, so a trailing `/` makes CORS return 400; Render did not redeploy on merge, so the API ran pre-SHOP-011 code (405 on preflight) until a manual deploy |
| 11/12/2026 | Docker (OPS-1): `python:3.14-slim` + uv, non-root user `app`, `.dockerignore` (no `.env`, Windows `.venv`, tests), image 515 MB; config at run time via `--env-file .env.docker` (database host `host.docker.internal`) | same image everywhere, no secrets inside the image; dependencies copied before code, so a code-only rebuild uses the cache (7/7 CACHED, 4 s) |
| 14/12/2026 | CI (OPS-3): GitHub Actions job `test` = `uv sync` + `ruff check .` + `pytest` against a PostgreSQL 17 **service container**, fake secrets only; ruleset on `main`: PR required + check `test` must pass; actions pinned (`setup-uv@v10.4.2`, no floating `v10` tag exists) | ruff: one fast tool for lint + import order, fixes most issues itself; real PostgreSQL instead of SQLite/mocks: tests use Postgres features and Alembic migrations, so a fake DB would pass where production fails; the guard was tested by breaking it (direct push → GH013, red PR → BLOCKED) |

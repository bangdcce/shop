# Shop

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
```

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

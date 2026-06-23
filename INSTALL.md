# Installation & Setup

## Prerequisites

- **Docker** and **Docker Compose** (recommended path), or
- **Python 3.12+** with [`uv`](https://docs.astral.sh/uv/) and **Node.js 18+**
  with npm, if you want to run the two services manually for development.

## Option 1: Docker Compose (recommended)

From the repository root:

```bash
docker compose up --build
```

- App: http://localhost:8080
- API directly / Swagger UI: http://localhost:8000/docs

SQLite data is stored in a named Docker volume, so it persists across
`docker compose down` / `up` cycles (use `docker compose down -v` if you
want to wipe it).

To stop:

```bash
docker compose down
```

## Option 2: Run the services manually

Useful for active development (hot reload on both sides).

**1. Backend** — in one terminal:

```bash
cd backend
uv sync
uv run uvicorn app.main:app --reload
```

Runs at http://localhost:8000. Interactive API docs at `/docs`.

**2. Frontend** — in a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Runs at http://localhost:5173. The Vite dev server proxies `/api/*` to the
backend on `:8000` automatically — no environment variables to configure.

## Running the test suites

```bash
# Backend (59 tests)
cd backend
uv run pytest

# Frontend (38 tests)
cd frontend
npm run test
```

## Troubleshooting

- **`COPY ... not found` during `docker compose build`**: you're likely
  building from a stale/partial copy of the repo. Re-clone or re-extract and
  confirm `frontend/nginx.conf` and `frontend/Dockerfile` both exist before
  rebuilding (`docker compose build --no-cache` to also bust any stale layer
  cache).
- **Port already in use**: something else on your machine is bound to
  `8000`, `8080`, or `5173`. Stop that process or adjust the port mapping in
  `docker-compose.yml` / `vite.config.ts`.

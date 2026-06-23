# ADR-0001: Architecture & Scope Decisions

## Status
Accepted

## Context
Code challenge: build a runnable e-commerce app with Product CRUD, CSV import,
search, and a fake-payment purchase flow, with a UI for all three, dockerized,
documented. Several requirements were intentionally underspecified; this ADR
records the interpretations and trade-offs chosen, and what was considered
instead.

## Decisions

### Stack
- **Backend**: Python 3.12 + FastAPI + SQLAlchemy, managed with `uv`.
- **Frontend**: React + TypeScript (Vite).
- **Database**: SQLite, accessed via SQLAlchemy.
  - *Alternative considered*: PostgreSQL. Rejected for this challenge because
    it adds an extra container and connection-config surface for no real
    benefit at this scale; SQLite is genuinely sufficient for a local/demo
    e-commerce app and keeps `docker-compose up` trivial. The repository
    boundary (SQLAlchemy) is the same either way, so swapping to Postgres
    later is a connection-string change, not a rewrite.

### Deployment topology
- `docker-compose` with two services: `api` (FastAPI) and `web` (React,
  served via a small static server / nginx after build).
  - *Alternative considered*: single container serving the built frontend
    from FastAPI's static files. Simpler, but less representative of how a
    real system is deployed and scaled independently. Chosen for the
    "enterprise-grade" framing of the challenge.
  - **Implementation**: the `api` container runs as a non-root user (`appuser`,
    uid 1000) rather than root, with the SQLite file persisted to a named
    Docker volume (`db-data`) mounted at `/app/data`, so data survives
    `docker compose down`/`up` cycles (but not `down -v`). The `web` container
    is a multi-stage build — Node only in the build stage, the final image is
    plain `nginx:alpine` serving the static bundle, with an `/api/` location
    block that reverse-proxies to `http://api:8000/` and strips the `/api`
    prefix (mirroring the Vite dev-server proxy exactly, so frontend code
    never changes between environments). `web` waits on `api`'s healthcheck
    (`GET /health`) via `depends_on: condition: service_healthy` rather than
    a fixed sleep/retry count. Both the API (`:8000`) and the app (`:8080`)
    are published to the host — the former for direct API/Swagger access
    during review, the latter as the actual app entry point.

### Authentication / users
- **No login/auth system.** The brief never mentions accounts. Building real
  auth would be meaningful scope creep for a 1-2 day challenge and would
  distract from the features actually being graded.
- Cart identity is a client-generated UUID stored in `localStorage`, sent as
  a header/param on cart requests. This keeps the cart genuinely relational
  in the database without a fake login screen.
  - *Documented future work*: JWT-based accounts, per-user order history.

### Purchase flow
- Real cart (`Cart`, `CartItem`) + checkout, rather than a single "buy now"
  button. Checkout creates an `Order` + `OrderItem` rows that **snapshot**
  product name/price at time of purchase (orders must not change retroactively
  if a product's price changes later — this is standard e-commerce practice).
- Order `status` is hardcoded to `paid` immediately with a fake
  `payment_reference` (no real payment provider, per the brief).
- Checkout decrements `Product.stock`; insufficient stock is a 409 error.

### Category field
- Modeled as a free-text string, not a hard server-side enum. The brief says
  "string/enum," but the provided sample CSV contains 18 distinct category
  values — constraining to a fixed list server-side risks rejecting valid
  products. The frontend search/filter UI surfaces a dropdown of distinct
  category values currently in the database, giving enum-like UX without
  rigid validation.

### Money representation
- Prices stored as `Numeric` (fixed-point), never `float`, to avoid rounding
  errors in currency math.

### CSV import semantics
- **Upsert by SKU**: existing SKU -> update; new SKU -> insert.
- **Partial success**: a bad row does not fail the whole batch. The endpoint
  returns a per-row report: `{imported, updated, skipped, errors: [{row, reason}]}`.
- Row validation rules:
  - Required: `name` (non-empty after trim), `sku` (non-empty after trim),
    `price` (parses to a non-negative number after stripping a leading `$`),
    `stock` (parses to a non-negative integer).
  - Optional: `description`, `weight_kg` (blank -> `null`, meaning "unknown,"
    distinct from an explicit `0`), `category` (blank -> `"Uncategorized"`).
  - Fully blank rows are skipped silently (not counted as errors).
  - A SKU repeated later in the *same file* is flagged as a row error
    (`duplicate SKU within file`) and skipped; the first occurrence in the
    file is the one that gets upserted.
- The example CSV provided with the challenge was downloaded on **2026-06-20**
  and turned out to double as an adversarial test fixture: currency-formatted
  prices, a non-numeric price (`"free"`), negative stock, blank/whitespace-only
  names, an XSS payload (`<script>...`) and a SQL-injection payload
  (`Robert'); DROP TABLE...`) as product names, properly CSV-escaped commas
  and quotes, and a SKU repeated three times with different data. The
  validation rules above and the test suite are written specifically to
  exercise each of these cases.
- Security note: SQL injection is structurally prevented by using the ORM's
  parameterized queries (never raw string interpolation). XSS is prevented by
  React's default escaping of text content (no `dangerouslySetInnerHTML`
  anywhere in the codebase). Both are covered by explicit tests rather than
  assumed.

### Migrations
- No Alembic for this challenge; tables are created at startup via
  `Base.metadata.create_all`. Documented as a deliberate scope trade-off for
  a time-boxed challenge — Alembic would be the right call for a real,
  evolving production schema.

### AI usage disclosure
- Built with AI assistance per the challenge's explicit allowance. Per the
  instruction to remove comments from AI-assisted code, the codebase favors
  self-documenting names and short docstrings on public functions over inline
  comments; no comments are left in committed code.

## Frontend

- **Stack**: Vite + React + TypeScript, TanStack React Query for data
  fetching/caching/mutations, React Router for the four screens (catalog,
  product form, cart, order history/confirmation), Tailwind v4 for styling.
  - *Alternative considered*: plain `fetch` + `useState` everywhere. Rejected
    because React Query's cache invalidation (e.g. re-fetching the catalog
    after a CSV import or a delete) and built-in loading/error state would
    otherwise be hand-rolled in every component.
- **API access in dev**: Vite proxies `/api/*` to the FastAPI backend on
  `:8000` (see `vite.config.ts`). The frontend code always calls relative
  `/api/...` paths, never an absolute backend URL. In production, the nginx
  container serving the built frontend will carry an equivalent reverse-proxy
  rule, so the same frontend code runs unmodified in both environments — no
  `VITE_API_URL` environment juggling between dev and prod.
- **Cart identity**: a UUID generated client-side via `crypto.randomUUID()`
  and persisted in `localStorage`, consistent with the no-auth decision above.
  Every cart/order call is scoped by this id.
- **Design direction**: rather than a generic admin-dashboard look, the UI
  leans into the subject matter — SKU and price are always rendered together
  in a small bordered monospace "tag," visually echoing a real inventory
  label, repeated consistently across the catalog, cart, and order
  confirmation screens. Palette is a cool paper/slate base with a forest-green
  accent, deliberately avoiding the cream-background-plus-terracotta look
  that's become an AI-generated-UI default.
- **Money values**: the backend serializes `Decimal` fields as JSON strings
  (e.g. `"89.99"`) to avoid floating-point ambiguity on the wire; the
  frontend parses them only at the point of display (`formatMoney`), never
  for storage or transmission.

## Docker / deployment

- **Two services, one compose file**: `api` (FastAPI, port `8000`) and `web`
  (nginx serving the built React app, port `8080` on the host to avoid
  needing root for port 80). This matches the docker-compose decision
  recorded above.
- **`web` is the single entry point in practice**: nginx serves the static
  build and reverse-proxies `/api/*` to the `api` container (stripping the
  `/api` prefix, mirroring the Vite dev proxy exactly), so the browser only
  ever talks to one origin (`:8080`) and never hits CORS in the dockerized
  setup. The permissive CORS middleware in FastAPI is kept anyway as a
  harmless safety net for hitting the API directly (e.g. Swagger UI on
  `:8000/docs`) — not because the deployed app needs it.
- **`api` healthcheck gates `web`'s startup** (`depends_on: condition:
  service_healthy`) using a plain `python -c "urllib.request..."` check —
  no extra package needed since Python is already the runtime.
- **SQLite persistence**: a named volume (`db-data`) is mounted at
  `/app/data` so the database survives `docker compose down`/`up` cycles,
  not just container restarts.
- **Backend image**: dependencies are synced in a separate layer *before*
  application code is copied in (`uv sync --frozen --no-dev
  --no-install-project`, then copy `app/`, then `uv sync --frozen --no-dev`
  again), so editing application code doesn't invalidate the dependency
  install layer on rebuild. `--no-dev` excludes pytest/httpx from the image
  entirely — test tooling has no business in a runtime image. The container
  runs as a non-root user.
  - This also required adding `[tool.uv] package = false` to
    `pyproject.toml`: without it, `uv sync` would try to build/install this
    project itself as an importable package once `app/` existed, and would
    fail to find one matching the project's name (the code lives in a plain
    `app/` directory, not a package laid out for that). This is an
    application, not a library, so disabling that behavior is correct, not
    a workaround.
- **Frontend image**: multi-stage — `node:22-alpine` builds the static
  assets, only the `dist/` output is copied into the final `nginx:1.27-alpine`
  stage. `node_modules` and the toolchain never ship in the runtime image.
- **Caveat**: I could not run `docker compose up` myself to verify this end
  to end — this sandbox has no `docker` binary and no network access to any
  container registry. Everything here is written from documented patterns
  and reasoned through carefully (and the underlying `uv`/npm/nginx pieces
  were each verified independently), but this is the one part of the
  project that still needs a real run-through before treating it as done.

# Gila Market — E-Commerce Code Challenge

A small e-commerce app: product catalog with CRUD, CSV import, search/filtering,
and a cart-to-checkout purchase flow (fake payment). Backend is FastAPI +
SQLAlchemy + SQLite; frontend is React + TypeScript + Vite, styled with
Tailwind. Both are containerized behind nginx via Docker Compose.

## Quick start

See [`INSTALL.md`](INSTALL.md) for full setup instructions (Docker and
manual). The short version:

```bash
docker compose up --build
```

- App: http://localhost:8080
- API directly (Swagger UI): http://localhost:8000/docs

## What's here

- **Product CRUD** — create, edit, delete, with SKU-uniqueness and input
  validation.
- **CSV import** — upload a CSV, upsert by SKU, partial-success report
  (imported/updated/skipped/row errors). See [CSV import](#csv-import) below.
- **Search** — text (name/SKU/description), category, and price-range
  filters, paginated.
- **Purchase flow** — a real cart (not just a "buy now" button), checkout
  with a faked payment, order confirmation, and order history.

## Approach & key decisions

The full reasoning and alternatives considered for each call below live in
[`docs/decisions/0001-architecture-decisions.md`](docs/decisions/0001-architecture-decisions.md).
The short version:

| Area | Decision | Why |
|---|---|---|
| Database | SQLite | Sufficient at this scale; keeps `docker compose up` trivial. Swappable to Postgres later via connection string only — the ORM boundary doesn't change. |
| Deployment | Two containers (`api`, `web`/nginx) | More representative of a real deployed system than one container serving everything; nginx also reverse-proxies `/api` so frontend code is identical in dev and prod. |
| Auth | None | Not in the brief; building real accounts would be scope creep for a time-boxed challenge. Cart/order history instead use a client-generated UUID in `localStorage`. JWT-based accounts are documented as future work, not an oversight. |
| Purchase flow | Real cart + checkout, not "buy now" | Demonstrates actual relational modeling (`Cart`/`CartItem`/`Order`/`OrderItem`) rather than a single button. Checkout is atomic — if any line item lacks stock, nothing is mutated. |
| Order data | Snapshots name/price into `OrderItem` at checkout | Orders shouldn't change retroactively if a product's price changes later — standard e-commerce practice, and lets a product be deleted later without corrupting order history. |
| Category | Free-text string, not a hard enum | The provided sample CSV alone has 18 distinct categories; rejecting valid products over an unfamiliar category string is bad behavior for a real catalog. |
| Money | `Decimal`, never `float` | Avoids floating-point rounding bugs in currency math. Serialized as JSON strings on the wire for the same reason. |
| CSV import | Upsert by SKU, partial success per row | A bad row shouldn't fail the whole batch; see below — this also turned out to be load-bearing, not just a nice-to-have. |

## CSV import

The example CSV (linked from the challenge doc) was downloaded on
**2026-06-20**.

Worth calling out explicitly: this file isn't just sample data — it's an
adversarial test fixture. It contains currency-formatted prices (`$29.99`),
a non-numeric price (`"free"`), negative stock, a blank name and a
whitespace-only name, an XSS payload and a SQL-injection payload as product
*names*, properly CSV-escaped commas/quotes, and one SKU repeated three times
with different data. The import validation and the backend test suite
(`tests/test_csv_import.py`) are written specifically to exercise each of
these:

- **Required**: `name`, `sku` (non-empty after trimming), `price` (parses to
  a non-negative number after stripping a leading `$`), `stock` (parses to a
  non-negative integer).
- **Optional**: `description`; `weight_kg` (blank → `null`/unknown, not `0`);
  `category` (blank → `"Uncategorized"`).
- Fully blank rows are skipped silently.
- A SKU repeated later in the *same file* is flagged as a row error and
  skipped — only the first occurrence in the file is applied.
- The XSS and SQL-injection payloads are stored as inert strings: SQL
  injection is structurally prevented by the ORM's parameterized queries,
  and XSS is prevented by React's default text-escaping (no
  `dangerouslySetInnerHTML` anywhere in the codebase). Both are covered by
  explicit tests, not just assumed safe.

## Running locally without Docker

See [`INSTALL.md`](INSTALL.md#option-2-run-the-services-manually) for the
full manual setup (backend + frontend, each in its own terminal, with hot
reload).

## Tests

See [`INSTALL.md`](INSTALL.md#running-the-test-suites) for the commands.
59 backend tests, 38 frontend tests.

Backend tests cover CRUD validation, the CSV import run against the real
provided file (including its adversarial rows), search filtering, and —
the part most worth reading if you only read one test file — cart/checkout
atomicity and the price-snapshot/foreign-key behavior in
`tests/test_cart.py`.

Frontend tests cover API error-message parsing, cart-id persistence, the
checkout → order-confirmation flow, and component-level interaction logic
(a real bug — a quantity input that clamped on every keystroke instead of
only at submit — was caught and fixed via this suite).

## API reference

| Endpoint | Purpose |
|---|---|
| `POST /products` | Create (409 on duplicate SKU) |
| `GET /products?skip=&limit=` | Plain list |
| `GET /products/{id}` | Get one (404) |
| `PUT /products/{id}` | Partial update |
| `DELETE /products/{id}` | Delete (409 if referenced by an active cart) |
| `POST /products/import` | CSV upload, upsert-by-SKU, partial-success report |
| `GET /products/categories` | Distinct category list |
| `GET /products/search?q=&category=&min_price=&max_price=&skip=&limit=` | Filtered, paginated, returns `total` |
| `GET /cart/{cart_id}` | Get/auto-create a cart |
| `POST /cart/{cart_id}/items` | Add item (increments if already present) |
| `PATCH /cart/{cart_id}/items/{item_id}` | Set quantity |
| `DELETE /cart/{cart_id}/items/{item_id}` | Remove item |
| `POST /cart/{cart_id}/checkout` | Atomic checkout → Order, decrements stock, clears cart |
| `GET /orders?cart_id=` | Order history (optionally filtered) |
| `GET /orders/{id}` | Single order detail |
| `GET /health` | Liveness |

## Known limitations / future work

- **No authentication.** Cart/order identity is a client-side UUID with no
  verification — fine for a demo, not for production. JWT-based accounts
  would be the next step.
- **No database migrations.** Tables are created via
  `Base.metadata.create_all` at startup rather than Alembic. A reasonable
  trade-off for a time-boxed challenge with a schema that isn't actually
  evolving; the wrong call for a real production system.
- **No cleanup job for abandoned carts.** Cart rows are never deleted, just
  emptied at checkout. Harmless at this scale, but a real system would want
  a TTL or periodic sweep.
- **Frontend test coverage is intentionally focused**, not exhaustive — it
  covers the cart/checkout critical path, API error handling, and the
  components with actual branching logic, rather than every page (the
  product list and form pages are covered by the backend's validation
  tests and manual review, not component tests).

## AI usage disclosure

Built with AI assistance (Claude), as explicitly permitted by the challenge.
Per the instruction to remove comments from AI-assisted code, the codebase
favors self-documenting names over inline comments; no `#`/`//` comments are
left in committed application code.

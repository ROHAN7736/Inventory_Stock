# Multi-tenant inventory system

Django REST Framework, PostgreSQL, React (Vite).

## Setup
1. Create `.env` with SECRET_KEY, DEBUG=1, DB_NAME, DB_USER, DB_PASSWORD, DB_HOST=localhost, DB_PORT=5433
2. 2. `docker compose up -d db` (starts PostgreSQL on port 5433)
3. In `backend`: `pip install -r requirements.txt`, `python manage.py migrate`, `python manage.py seed`, `python manage.py runserver`
4. In `frontend`: `npm install`, `npm run dev`

API docs: http://localhost:8000/api/docs/
Tests: `python manage.py test` (4 tests: tenant isolation, transfer atomicity, negative stock, roles)

## Demo login
owner@seed.com (Admin), manager@seed.com, staff@seed.com. Password: Seed@12345

## Architecture decisions
- Shared database with a company column; querysets are filtered by company.
- Immutable movement ledger, plus a StockLevel table updated in the same transaction for fast reads.
- The product row is locked during a movement, so concurrent changes cannot oversell.
- Weighted average cost is updated on each purchase.
- JWT auth with refresh tokens; roles Admin, Manager, Staff enforced in the backend, and the UI hides what a role cannot do.

## Skipped
- Invite emails (the link is logged and shown on the Users page).
- Tenant settings screen (the negative stock flag has no API).
- Movement dropdowns show only the first 20 products and warehouses.
- Movement and dashboard tables show product IDs instead of names.
- Supplier screen (API only), reports pagination, all bonus items.
- `docker compose up` for the full stack was not tested.

## With more time
More tests, the missing screens, real invite emails, a production server setup.
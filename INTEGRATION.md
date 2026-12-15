# Viridian integration review

This guide supersedes the frontend-only handoff in TEAM-INTEGRATION.md and MEMBER3-DELIVERY.md. Those files describe the pre-merge baseline.

## Windows PowerShell

Use the integration checkout root. PostgreSQL, Django and Vite are separate processes. The test machine has a dedicated persisted PostgreSQL 18 cluster outside the checkout. Keep the private .env, database and media directory out of Git. Never point automated tests at a shared database.

```powershell
$pg = 'C:\Program Files\PostgreSQL\18\bin'
$data = Join-Path (Resolve-Path ..) 'pg-viridian'
& "$pg\pg_ctl.exe" -D $data status
# Only when this dedicated cluster is stopped
& "$pg\pg_ctl.exe" -D $data -l "$data\server.log" -o "-h 127.0.0.1 -p 55484" start
```

Other machines should provision a fresh PostgreSQL database with a dedicated role. Copy .env.example to .env only if absent. Set a unique random DJANGO_SECRET_KEY, DB_NAME, DB_USER, DB_PASSWORD, DB_HOST and DB_PORT. Keep debug off. The local integration database is viridian_integration on 127.0.0.1 port 55484. Use an isolated role with test database creation privileges for Django tests. Do not run migrations against someone else's database.

```powershell
# First install only, on a fresh checkout and empty database
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe manage.py migrate
Set-Location frontend
npm.cmd ci
```

Backend terminal from repository root

```powershell
.\.venv\Scripts\python.exe manage.py check
.\.venv\Scripts\python.exe manage.py runserver 127.0.0.1:8184 --noreload
```

Frontend terminal from repository root

```powershell
Set-Location frontend
$env:DJANGO_PROXY_TARGET='http://127.0.0.1:8184'
npm.cmd run build
npm.cmd run preview -- --host 127.0.0.1 --port 4190 --strictPort
```

Open http://127.0.0.1:4190/signin or /register. Use npm.cmd run dev -- --host 127.0.0.1 --port 5190 --strictPort for development. Vite forwards /api/v1/ to Django. Change both ports together if moving Django. Real hosting needs HTTPS, an API reverse proxy, private media and SPA history fallback. Vite preview and runserver are local tools only.

## Layout and contracts

* config/ configures Django, PostgreSQL and JWT. accounts/ provides /api/v1/accounts/ with POST register/, login/, token/refresh/, token/verify/, logout/ and GET me/. Registration is citizen-only. Staff are provisioned separately. The frontend stores the token pair in session storage.
* grievances/ provides authenticated categories/ and citizen-owned list, create, detail, update and delete under /api/v1/grievances/. Submitted records permit editing and deletion. POST {id}/attachments/ uses multipart file. GET {id}/attachments/{fileId}/file/ checks owner, admin or assigned officer. Attachment deletion remains owner-only. Filtering supports search, category name, status and ordering. Responses include status history, department and resolution.
* administration/ mounts /api/v1/administration/. Admin-only dashboard/ includes the active officer selector. dashboard/stats/ gives counts, department breakdown and recent daily totals. departments/ supports list, create, update, soft delete and reactivation. grievances/ supports scoped list and detail, search, status, category ID, area, group, department, assigned_officer, ordering and page/page_size. include_history=1 includes grievance activity for audit. Analytics, CSV and geographic views aggregate all authorized pages in the browser. Directories still filter locally.
* PATCH grievances/{id}/assign/ accepts department and/or assigned_officer. First assignment acknowledges a submitted case to prevent subsequent citizen edits. PATCH grievances/{id}/update_status/ takes status, remarks and resolution_notes. GET grievances/{id}/history/ returns recorded changes. Officers may only read assigned cases and progress or resolve active work. Admins assign and manage status. Remarks on transitions are visible to citizens. History covers assignments and status, not a comprehensive system audit.
* /api/v1/notifications/ provides recipient-only list and detail plus PATCH {id}/mark_read/. Read state and links use the grievance ID. Updates load on navigation or refresh. No push service.
* frontend/src/services/ holds Axios, JWT and provider adapters. frontend/src/pages/ contains the public, auth, citizen and staff screens. The public map uses labeled examples. Reports map authorized pins only. OpenStreetMap tiles need external connectivity. Manual entry works independently of address search.

## Backend changes for team review

Removed duplicate routes, invalid department assignment action, duplicate fields and decorators. Restored status and history actions to the grievance viewset. Added row locks, assignment notifications, scoped staff evidence reads, officer permissions, dashboard roster and query support without a schema migration. Confirm the assignment acknowledgement policy and visible remarks with the team. Review production retention, rate limits, media validation and operational monitoring before deployment.

## Verification

Run manage.py check, makemigrations --check --dry-run, migrate --check and test in the dedicated environment. In frontend run npm.cmd run lint, npm.cmd run build, node tests/preview.mjs and node tests/member3.mjs. The last script uses intercepted fixtures, including Field Worker. tests/integration.mjs uses real writes against the loopback Django service and the built frontend. Only run against a disposable or authorized QA database. Supply QA_RUN as a unique numeric suffix, QA_PASSWORD as a fresh strong secret in the process environment, and DJANGO_PROXY_TARGET as above. Provision admin<suffix>@example.invalid and officer<suffix>@example.invalid with matching roles and the test password. Set the officer's full name to Officer <suffix>. The script registers a citizen. Screens are ignored under frontend/qa-output/. No production demo accounts are included.

## Coverage and dependencies

Using the 58-row Member 3 checklist, count a working interface awaiting a service as one frontend point and partial interfaces as half. Count only complete features for the functional score. Rows 12, 24, 25, 28, 29, 32 (grievance-level), 33, 34, 35, 38, 44, 45, 47 (authenticated maps) and 48 (grievance queries) join the original 15. That gives 29 complete, 26 service-dependent interfaces and 3 partial (6, 57, 58). UI coverage is 56.5/58 or 97.41%. Functional coverage is 29/58 or 50%. These are scope estimates, not a test pass rate or deployment certification.

* Member 1 — verification, recovery/reset, profile and password changes, Field Worker identity and authorization.
* Member 2 — staff management beyond active officer selection, worker assignments and proof, standalone private remarks, escalations, SLA, resolution confirmation, reopening, feedback, synced drafts, public location redaction and broader audit coverage.
* AI owner to confirm — classification, priority, duplicate suggestions, routing, proof checks, forecasts and assistant APIs.
* Member 3 — connect the above when contracts arrive, finish Field Worker navigation, time-series forecast UI and conversation continuity, recheck device accessibility and optimize large bundles.

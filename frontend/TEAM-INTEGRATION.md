> Historical frontend baseline. See [the integration guide](../INTEGRATION.md) for the merged APIs, current setup and remaining dependencies.

# Viridian frontend integration

Run from frontend on the frontend branch with Node and installed dependencies. First verify that Django is actually listening on the configured port. The presentation server on 8184 was offline at final handoff. Its temporary runtime lost its Python sources. The final smoke test used the intact QA snapshot separately on port 43845 and stopped it afterward.

```powershell
$env:DJANGO_PROXY_TARGET='http://127.0.0.1:8184'
npm.cmd run dev -- --host 127.0.0.1 --port 5190 --strictPort
```

Use http://127.0.0.1:5190/signin. For a production bundle use npm.cmd run build and npm.cmd run preview -- --host 127.0.0.1 --port 4190 --strictPort. Vite proxies /api/v1/ in both modes. Production hosting needs the same proxy, SPA history fallback and HTTPS. The existing local Django presentation service uses temporary SQLite on port 8184. Do not restart the separate demo launcher if you need its current data. Verify PostgreSQL and private media persistence with Member 1 before deployment. Port 8000 was occupied by another service. Never send credentials there without verifying the target.

The normal sign-in has no role picker. Public registration is citizen-only. Development demo flags no longer enable authentication. Server-authenticated CITIZEN, ADMIN and OFFICER select the respective dashboards. FIELD_WORKER has a guarded route, but is unsupported by the current user model. Only the isolated test runner supplies the missing role and staff records.

## Current contract

Verified against member-1-backend d04c734. All operations below use /api/v1/. JWTs live in sessionStorage. Access uses Bearer authorization. Keep secrets out of VITE_ variables.

| Method and path | Input | Result |
|---|---|---|
| POST accounts/register/ | name, email, password | user |
| POST accounts/login/ | email, password | access, refresh, user {id,name,email,role} |
| POST accounts/token/refresh/ | refresh | rotated access and refresh |
| POST accounts/token/verify/ | token | JWT validity only, optional |
| GET accounts/me/ | authenticated | user |
| POST accounts/logout/ | authenticated, refresh | 204 |
| GET grievances/categories/ | authenticated | active [{id,name}] |
| GET grievances/ | citizen, page and page_size up to 50 | count, next, previous, results |
| POST grievances/ | title, description, category_id, location, paired latitude/longitude or nulls | grievance with reference_number |
| GET, PATCH, DELETE grievances/{id}/ | owner, updates use creation fields | grievance or 204. Edits and deletion require SUBMITTED. PUT is redundant with PATCH |
| POST grievances/{id}/attachments/ | multipart file, one per request | attachment metadata |
| GET grievances/{id}/attachments/{fileId}/file/ | owner | private binary |
| DELETE grievances/{id}/attachments/{fileId}/ | owner while submitted | 204 |

Location is stored as a single string. Coordinates are decimal degrees at six places. Five files maximum by default, 10 MiB each, JPEG, PNG, WebP or PDF. Save replacements before removing originals. At capacity, free a slot explicitly first. A failed attachment is retried separately. Server idempotency and atomic replacement remain needed for ambiguous network failures.

Citizen history uses server paging by default. Custom filtering, counts, personal charts and reference matching use the owner-scoped list across all pages until server queries are available. Reference format is CIV-YYYYMMDD-32HEX. The homepage continues to label its public map and figures as examples. These are separate from private reports. Address lookup stays off unless an approved VITE_GEOCODER_URL is supplied.

Drafts are opt-in IndexedDB records including files, scoped by user ID and browser origin. Device storage is not encrypted by the app or synchronized. An ID scopes normal app reads, it is not a security boundary on shared devices. Preferences are local display settings, not email subscriptions. Do not use local drafts for sensitive material on a shared computer.

## Pending adapters

These are frontend function signatures, not claims that HTTP endpoints exist. Register approved functions in src/services/extensions.js. A provider receives (input, {signal,progress}) and resolves to the normalized data below. Mutations must reject on any failure and report status 409 for stale records. Never infer permissions from the browser. Reject unauthorized requests server-side and scope lists to the authenticated user. Supply ISO dates and stable IDs. Adapter functions should unwrap pagination or translate the UI to the agreed server parameters.

| Owner to confirm | Operation | Input → output |
|---|---|---|
| M1 | forgot, resend | {email} → accepted, generic for unknown accounts |
| M1 | reset, verify | {token,password} or {token} → confirmed. Reject with code invalid or expired. Links use /reset-password?token= or /verify-email?token= |
| M1 | profile, password | {name,email} or {current,password} → account or confirmed change |
| M1/M2 | citizen detail extensions | Include history [{status,at,note}], department, priority, due_at, resolution, feedback and permitted operations on owned grievances |
| M2 | confirm, reopen, feedback | {id,version,reason?} or {id,version,rating:1..5,comment} → updated grievance in Django shape |
| M2 | departments, users, officers, workers | {} → [{id,name,status,code?,description?,email?,role?,departmentId?,department?,openCount?,overdueCount?,assignments?}]. Status Active or Inactive |
| M2 | directory key + .save, .activate, .deactivate | {id?,version?,name,...editedFields} or {id,version,reason} → changed record. Only administrators can provision staff |
| M2 | queue, assigned, tasks | {} → scoped records described below. Include allowed transitions, escalation options and permissions |
| M2 | assignOfficer, assignWorker | {id,version,assigneeId,note} → updated case |
| M2 | transition, remark, escalate | {id,version,status?,note} or {id,version,action,reason} → updated case |
| M2 | evidence, review, resolve | {id,fileId} → private Blob. {id,version,fileId,note,decision?} → updated case. Approve, Reject or Request correction |
| M2 | start, progress, complete | {id,version,note?,before?,after?} → updated task. Both file IDs needed on completion |
| M2 | workPhoto | {id,stage:before or after,file,replaceId?} → {id,stage,name}. Report upload percent 0–100 and preserve old evidence if replacement fails |
| M2 | notifications, read | {} → [{id,title,message,read,kind}] where kind is updates, deadlines or assignments. {id} → marked read |
| M2 | audit | {} → [{id,actor,action,at,reference,note,from,to}] |
| AI | classify | {title,description} → {issue,category,severity,priority,department,confidence}. Category must match an active choice |
| AI | duplicates | {title,description,category,location} → privacy-filtered [{reference,title,summary}] |
| AI | verification | {id} → {assessment,confidence,reason} based on authorized before and after images. Human review remains separate |
| AI | forecast, assistant | {query} → [{asset,period,risk:0..100,reason}] or {answer}. Agree privacy, retention and retry rules before enabling |

A staff record contains id, version, reference, title, description, category, priority, area, location {street,lat,lng}, department, officer, worker, status, created, dueAt, escalated, escalations, transitions, permissions, history and files [{id,name,stage}]. Task labels include To visit, In progress, Pending verification, Returned and Complete. Agree translation from actual backend values before enabling the role. Never manufacture status history. M1 currently recognizes SUBMITTED, ACKNOWLEDGED, IN_PROGRESS, RESOLVED and REJECTED.

## Regression checks

Run npm.cmd run lint, npm.cmd run build, node tests/member3.mjs and node tests/preview.mjs. The scripts require installed Edge. The first uses an ephemeral loopback test server with a test-only transform and intercepted API traffic. It never sends test credentials to Django. The second uses the built preview, checks signed-out guards and sends only anonymous GET requests to Django. Screens under qa-output/member3 are local QA artifacts.

For final acceptance use persistent staging accounts supplied by the team. Verify the same reference across citizen submission, administrator assignment, officer acknowledgement, worker completion with photographs, officer review, citizen confirmation or reopening, and feedback. Verify permissions via a second citizen and unrelated staff accounts. Test missed replies, concurrency, network interruption and persistence after restart.

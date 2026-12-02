# AI Scheduling Backend & OR-Tools CP-SAT Worker

Backend API (Node 24+ / Express 5) and AI timetable solver (Python `ortools>=9.11` CP-SAT) for the **ระบบจัดตารางสอนอัตโนมัติ** project.

## Local Development Setup (PowerShell)

```powershell
cd backend
npm ci
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r worker/requirements.txt
$env:PYTHON_BIN = (Resolve-Path .\.venv\Scripts\python.exe).Path
$env:DB_ADAPTER = 'memory' # or 'firebase' with backend/.env configured
$env:APP_ORIGIN = 'http://localhost:5173'
npm run dev
```

Verify health: `GET http://localhost:3000/api/health` → `{"ok":true}`.

## Tests & Full-Scale Benchmark

```powershell
cd backend
$env:PYTHON_BIN = (Resolve-Path .\.venv\Scripts\python.exe).Path
$env:DB_ADAPTER = 'memory'
npm test
npm run benchmark
```

- `npm test`: Unit + end-to-end API + CP-SAT + password reset + Preview/Apply cleaning tests.
- `npm run benchmark`: 8-group / 18-teacher / 21-room / 240-period benchmark across all rule combinations (~1.5–2.2s per case, `OPTIMAL`, independently validated).

## API Contract (`/api/...`)

All authenticated routes use same-origin / credentialed HTTP-only cookies (`ai_sched_access`, `ai_sched_refresh`). Direct mutation requests with an `Origin` header must match `APP_ORIGIN`.

| Area | Endpoint | Notes |
|---|---|---|
| Health | `GET /api/health` | Returns `{"ok":true}` |
| Auth | `GET /api/auth/config` | `{ selfRegister, googleEnabled, googleClientId, passwordResetEnabled }` |
| Auth | `POST /api/auth/register`, `/login`, `/refresh`, `/logout`, `GET /me` | Cookie session auth |
| Auth | `POST /api/auth/google` | `{ credential }` (Google GIS ID token) → server-side verified signup/login |
| Auth | `POST /api/auth/forgot-password`, `/reset-password` | Brevo single-use expiring reset links |
| Rules | `GET /api/rules` | Rule catalog (`room.type_match`, `teacher.leader_meeting`, `class.homeroom`, `time.activity_lock`, `class.shared_groups`) |
| Import | `POST /api/datasets/import` | `{ files, mode?: 'auto' \| 'preview' }` → `201` with `datasetId`, `version`, `counts`, `cleansing`, `suggestions`, `issues` |
| Review | `POST /api/datasets/:id/suggestions/apply` | `{ datasetVersion, suggestionIds }` → applies only confirmed suggestions (`409 VERSION_CONFLICT` on stale version) |
| Tables | `PUT /api/datasets/:id/tables/:type`, `POST /api/datasets/:id/validate` | Edit table rows and re-validate |
| Saved | `POST /api/datasets/:id/save`, `GET /api/datasets`, `GET /api/datasets/:id`, `DELETE /api/datasets/:id` | Deleting from saved list keeps data referenced by schedules |
| Decisions | `PUT /api/datasets/:id/decisions` | `{ datasetVersion, advisorMap, shared }` |
| Solve | `POST /api/solve-jobs` | Header `Idempotency-Key: <uuid>`, returns `202 { jobId, status }`; `422 POLICY_UNRESOLVED` if blocking issues or missing homeroom advisor |
| Solve | `GET /api/solve-jobs/:id`, `POST /api/solve-jobs/:id/cancel` | Poll every ~1.5s until `succeeded` / `failed` / `cancelled` |
| Schedules | `GET /api/schedules`, `GET /api/schedules/:id`, `POST /api/schedules/:id/validate`, `POST /api/schedules/:id/save` | Independent validation + save |
| Manual Edit | `POST /api/schedules/:id/edit` | `{ action: 'move' \| 'swap' \| 'split' \| 'merge' \| 'delete', dryRun?, ... }` — live validation + RTDB save; `split` cuts down to 1-period blocks, `merge` recombines adjacent same-subject blocks |
| Slot Assist | `POST /api/schedules/:id/available-slots` | `{ blockId, length? }` — returns all conflict-free target slots & available rooms |
| Export | `GET /api/schedules/:id/export?format=csv\|report` | CSV header order: `group_id,timeslot_id,subject_id,teacher_id,room_id` |
| Cleaned | `GET /api/datasets/:id/cleaned/:type`, `GET /api/datasets/:id/cleaning-log` | Cleaned table JSON & audit log |

## Render Deployment (`Dockerfile` + `render.yaml`)

- The root `Dockerfile` builds the Vue frontend and bundles it with Node 24 and the Python OR-Tools worker. Express serves the UI and API from the same HTTPS origin.
- Start command: `npm start` (port `3000`, health check `/api/health`).
- Set these `sync: false` environment variables in Render Dashboard:
  - `APP_ORIGIN` — Public HTTPS origin of the combined service, without a trailing slash. Password reset emails use this origin.
  - `FIREBASE_SERVICE_ACCOUNT_JSON` — Single-line Firebase service account JSON
  - `BREVO_API_KEY` — Brevo transactional API key (`xkeysib-...`)
  - `BREVO_SENDER_EMAIL` — Verified Brevo sender email
  - `GOOGLE_CLIENT_ID` — Google OAuth 2.0 Web Client ID (for Sign in with Google)
- `COOKIE_SAMESITE` is set to `lax` for the combined service.

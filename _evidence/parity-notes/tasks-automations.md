# Parity Notes — Tasks & Automations

## Evidence references used in this implementation pass

### Upstream docs
- `docs/automation/cron-jobs.md` → **"Schedules"** (at/every/cron), **"Main vs isolated execution"**, **"Storage & history"**.
- `docs/automation/cron-vs-heartbeat.md` → **"Quick Decision Guide"**.
- `docs/automation/webhook.md` → **"Endpoints"**, **"Auth"**, **"Security"**.

### Upstream code map
- `_evidence/upstream-code-map.md` → section **"Docs → Code mapping"** and cron location note **`src/cron/*` + gateway cron modules**.

### Our code paths (exact)
- DB schema bootstrap: `src/db/sqlite.ts` → `initDb()`.
- Task persistence: `src/tasks/store.ts` → `createTask`, `listTasks`, `updateTask`.
- Automation persistence + runs + idempotency: `src/automations/store.ts`.
- Schedule computation + loop: `src/automations/scheduler.ts` → `computeNextRunAt`, `runTick`, `rehydrateSchedules`.
- Approval policy: `src/automations/policy.ts` → `evaluateApprovalPolicy`.
- Gateway API routes: `src/gateway/server.ts`:
  - `/api/tasks`
  - `/api/automations`
  - `/api/automations/:id/run`
  - `/api/automations/:id/dry-run`
  - `/hooks/*` per-automation webhook trigger
  - `/api/approvals*`
- UI routes/pages:
  - `ui/public/tasks.html`, `ui/public/tasks.js`
  - `ui/public/automations.html`, `ui/public/automations-new.html`, `ui/public/automations-detail.html`, `ui/public/automations.js`
- Tests:
  - Unit/integration: `tests/automations-*.test.js`
  - E2E: `tests/e2e/tasks-automations.spec.ts`

## Upstream parity shipped (this commit series)
- Persistent Tasks + Automations + Runs + Approvals + Idempotency state.
- Scheduler with timezone-safe cron next-run computation and restart rehydrate.
- Webhook triggering with token auth + loopback guard + idempotency replay window + rate limit.
- Approval gate creation/decision flow and audit traces for task/automation lifecycle.
- Web-first UI flow for task board and automation create/detail/runs.

## Top 5 parity gaps remaining
1. Cron CLI parity surface is not implemented.
2. Main vs isolated delivery modes parity is partial (no full delivery-mode matrix yet).
3. Retention/ops knobs for runs/history are not yet exposed.
4. Upstream endpoint/payload compatibility matrix still partial beyond wake/agent aliases.
5. Scheduling UX still focused on API-first shape (UI wizard for `at/every` not yet added).

## 100× better upgrade shipped
- **Dry-run mode with pinned Canvas diff preview**.
- Endpoint: `POST /api/automations/:id/dry-run`.
- Safety: no tool/skill executors are invoked; no webhook/action dispatch path is used; no outbound request calls are made in the dry-run code path.
- Testability: covered by API test + E2E dry-run scenario that asserts Canvas creation, diff block presence, and pinned state.

## Plan/docs updated
- `_build_plan/09-Tasks-Automations.md` re-checked before implementation.
- `_build_plan/05-API-Contracts.md` re-checked for `/api/*` discipline.
- `docs/automations/overview.md` updated with dry-run guarantees.
- `docs/troubleshooting/automations.md` updated with dry-run troubleshooting.

## Drift Check (2026-02-15 verification pass)
- Upstream-aligned behaviors shipped: persistent scheduler/runs, approval gates, webhook idempotency/rate-limit, audit traces, and web UI task/automation flows.
- Dry-run upgrade shipped and validated in both integration and E2E.
- Remaining drift is concentrated in schedule breadth (`at`/`every`) and CLI parity.

## Drift Check (2026-02-15 webhook alias compatibility pass)
- Parity shipped: upstream-compatible alias endpoints `POST /hooks/wake` and `POST /hooks/agent` now route into the same internal webhook dispatcher used by per-automation paths.
- Security invariants kept: loopback guard, token auth, idempotency replay window, rate-limit, and approval enforcement are shared (single dispatch path in `src/gateway/server.ts` via `dispatchWebhookRun`).
- Audit improvements: alias-specific actions (`automations.webhook_alias_invoked`, `automations.webhook_alias_unresolved`) plus `aliasUsed`/`endpoint` metadata on run events.
- Test coverage added:
  - Integration: `tests/automations-webhook-api.test.js` (alias + approval + idempotency)
  - E2E: `tests/e2e/tasks-automations.spec.ts` (alias approval gate → run → audit visibility)

## Drift Check (2026-02-15 schedule at/every pass)
- Parity shipped: schedule kinds `at` and `every` added to trigger model and scheduler computation.
- Evidence refs:
  - Upstream docs: `docs/automation/cron-jobs.md` → “Schedules” (`at`, `every`, `cron`).
  - Our implementation: `src/automations/scheduler.ts` (`computeNextRunAt`, `rehydrateSchedules`, loop selection by `nextRunAt`).
- Persistence/rehydration: verified by integration coverage in `tests/automations-restart-persistence.test.js`.
- DST/timezone safety: validated via `tests/automations-dst.test.js` using Luxon-backed paths.
- Remaining top gaps: cron CLI surface, full delivery-mode parity, retention knobs, broader upstream payload compatibility.

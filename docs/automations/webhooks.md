# Automations Webhooks

Webhook automations provide HTTP trigger endpoints for automation runs.

## Endpoints

### Native endpoint (current)
- `POST <path>` where `<path>` matches the automation trigger `path` (example: `/hooks/automations/demo`).

### Upstream-compatible aliases
- `POST /hooks/wake`
- `POST /hooks/agent`

We support upstream endpoints for compatibility; internally they map to our unified automation trigger system.

## Alias mapping strategy
Aliases resolve the target automation in this order:
1. `automationId` (or `id`) from JSON body or query string.
2. `webhookPath` (or `path`) from JSON body or query string.

If no automation resolves, request is rejected with `404 automation_not_found` and an alias audit event is written.

### Example A — alias invoke via automationId
```bash
curl -X POST http://127.0.0.1:8765/hooks/wake \
  -H "Content-Type: application/json" \
  -H "x-openclaw-token: your-webhook-secret" \
  -H "Idempotency-Key: wake-001" \
  -d '{"automationId":"automation:123"}'
```

### Example B — alias invoke via webhookPath
```bash
curl -X POST http://127.0.0.1:8765/hooks/agent \
  -H "Content-Type: application/json" \
  -H "x-openclaw-token: your-webhook-secret" \
  -H "Idempotency-Key: agent-001" \
  -d '{"webhookPath":"/hooks/automations/demo"}'
```

### Unresolved alias example (and fix)
Request:
```bash
curl -X POST http://127.0.0.1:8765/hooks/wake \
  -H "Content-Type: application/json" \
  -H "x-openclaw-token: your-webhook-secret" \
  -d '{}'
```
Response:
```json
{ "error": "automation_not_found", "correlationId": "trace:..." }
```
Fix: provide either `automationId`/`id` or `webhookPath`/`path`.

## Security posture
- Loopback-only by default (`127.0.0.1` / `::1`).
- Default-deny CORS (only local control-ui origins are allowed globally).
- Same auth/idempotency/rate-limit/approval checks are used for native and alias endpoints.

## Auth
Send a token with either:
- `Authorization: Bearer <token>`
- `x-openclaw-token: <token>`

The token must match `secretRef` (strip the `secret:` prefix if present).

## Idempotency
Provide `Idempotency-Key` (header) or `idempotencyKey` (query param).
Replays within 24 hours return prior run id/status and emit an audit event with `idempotent_replay=true`.

## Rate limiting
Set `rateLimit` as `count/window` (examples: `10/min`, `60/hour`, `5/30s`).

## Approval enforcement
Approval policy is enforced for both native and alias endpoints.
If approval is required and missing, run is blocked and an approval request is created.

## Audit events
- `automations.webhook_alias_invoked`
- `automations.webhook_alias_unresolved`
- `automations.run_started`
- `automations.run_succeeded`
- `automations.run_failed`

Run events include metadata showing whether an alias endpoint was used.

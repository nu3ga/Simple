# Automations Webhooks

Webhook automations provide a simple HTTP trigger endpoint.

## Endpoint
- `POST <path>` where `<path>` matches the automation trigger `path` (e.g., `/hooks/automations/demo`).
- Loopback-only by default.

## Auth
Send a token with either:
- `Authorization: Bearer <token>`
- `x-openclaw-token: <token>`

The token must match `secretRef` (strip the `secret:` prefix if present).

## Idempotency
Provide `Idempotency-Key` (header) or `idempotencyKey` (query param). Replays within 24 hours return the prior run id/status and emit an audit event with `idempotent_replay=true`.

## Rate limiting
Set `rateLimit` as `count/window` (examples: `10/min`, `60/hour`, `5/30s`).

## Audit events
- `automations.run_started`
- `automations.run_succeeded`
- `automations.run_failed`

# Automations Troubleshooting

## Scheduler not firing
- Confirm the automation is **enabled**.
- Check that `nextRunAt` is populated.
- Review audit events for `automations.run_skipped` (overlap) or `automations.run_failed`.

## Webhook returns 401
- Verify token sent via `Authorization: Bearer <token>` or `x-openclaw-token`.
- Ensure `secretRef` matches the token (strip `secret:` prefix).

## Alias endpoint returns 404
- For `/hooks/wake` or `/hooks/agent`, pass `automationId` (or `id`) in JSON body/query.
- Alternative: pass `webhookPath`/`path` that matches an existing webhook automation trigger path.
- Check audit for `automations.webhook_alias_unresolved`.

## Webhook returns 403
- Loopback-only enforcement: call from `127.0.0.1` unless you have a secure tunnel.
- Approval required: check `/approvals` for pending requests.

## Webhook returns 429
- Rate limit exceeded; adjust `rateLimit` or retry later.

## Dry-run has no Canvas preview
- Confirm the automation still exists and the request is authenticated.
- Check that `/api/canvas/:id` returns the document id from dry-run response.
- If missing, inspect audit events for `automations.run_succeeded` metadata (`executionMode: dry_run`).

## Missing runs
- Runs are stored in SQLite; ensure `OPENCLAW_STATE_DIR` is consistent.

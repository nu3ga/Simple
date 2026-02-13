# Gateway Troubleshooting

## Gateway offline
**Symptoms:** UI can’t connect, status fails.
**Fix:** Ensure the gateway process is running and reachable on the configured port.

## Token mismatch / unauthorized
**Symptoms:** 401 errors, WS connection closes with unauthorized.
**Fix:** Ensure the client token matches gateway auth token; rotate/restart as needed.

## Pairing failure
**Symptoms:** DM messages ignored or pairing approval fails.
**Fix:** Verify pairing requests, approve correct channel/code, and retry.

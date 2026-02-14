# Channels Troubleshooting

## Token errors
**Symptoms:** Channel shows disconnected or errors after connect.
**Fix:** Re-check token, reconnect, and ensure the gateway has access to state storage.

## Pairing required
**Symptoms:** Inbound messages are ignored or blocked.
**Fix:** Request pairing for the chat id and approve the code. Confirm audit log has `channels.pair_approved`.

## Route unmatched
**Symptoms:** Messages appear in Channel Inbox as Unassigned.
**Fix:** Add or adjust routing rule (chat id and optional thread id). Verify audit log shows `routes.matched`.

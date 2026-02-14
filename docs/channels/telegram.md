# Telegram

## What it is
Telegram integration lets you route messages from a specific chat (and optional thread) into OpenClaw.

## Setup
1. Create a bot in BotFather and copy the **bot token**.
2. In **Integrations → Telegram**, paste the token and click **Connect**.
3. Ask the bot to send a message in the target chat to capture the chat id (or use a Telegram client that shows it).

> Tokens are stored in the state directory and are **never shown** in the UI or logs.

## Pairing (internal allowlist)
Telegram doesn’t require external approval, so pairing is internal:
1. Click **Request pairing** with the chat id (creates a pending request).
2. Use the generated code in **Approve**.
3. Only approved chats are allowed to route messages.

Audit events:
- `channels.pair_requested`
- `channels.pair_approved`

## Routing
Add a routing rule:
- **Channel:** telegram
- **Chat ID:** required
- **Thread ID:** optional
- **Agent:** target agent (default: main)

If no rule matches, the message is added to **Channel Inbox** as Unassigned.

## Troubleshooting
- **Token invalid / bot offline:** reconnect and verify the bot token.
- **Messages ignored:** confirm pairing approved and route rule matches chat/thread.
- **No routing:** check audit log for `routes.unmatched` entries.

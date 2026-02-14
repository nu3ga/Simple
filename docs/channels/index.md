# Channels & Integrations

## Overview
Channels connect external chat surfaces to the gateway. Each channel has:
- **Connection state** (connected / disconnected / error)
- **Pairing approvals** (internal allowlist)
- **Routing rules** that decide which agent/session receives a message

## Pairing model (safe by default)
Unknown DMs are **blocked** until you approve pairing. Pairing is an internal allowlist step:
1. **/pair** creates a pending pairing request for a chat or thread.
2. **/approve** marks it allowed.
3. Only approved chats are routed.

## Routing rules
Routing rules match on channel + chat id (+ optional thread id). If no rule matches:
- The message is placed into the **Channel Inbox** as **Unassigned**.
- An audit event records the unmatched route.

## Audit events
Channel-related actions show up in the audit log:
- `channels.pair_requested`
- `channels.pair_approved`
- `channels.message_received`
- `routes.matched`
- `routes.unmatched`

## Available channels
- [Telegram](./telegram.md)

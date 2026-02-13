# 07-Channels-Integrations

Evidence: README.md channels list; docs.json channels section; src/channels/*.

## Supported channels (parity target)
- WhatsApp, Telegram, Slack, Discord, Google Chat, Signal.
- iMessage (legacy) + BlueBubbles.
- Microsoft Teams, Matrix, Zalo, Zalo Personal.
- WebChat.

## Integration design
- Adapter interface: inbound message → gateway session routing; outbound response → channel client.
- Pairing/allowlist policy for DMs by default.
- Thread support where channel allows.

## Phase 1 scope
- Implement 1–2 channels (e.g., WebChat + Telegram) for vertical slice.

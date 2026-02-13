# 01-Parity-Matrix (Feature Parity Tracker)

Evidence sources: README.md; docs.json; docs markdown pages; GitHub HTML capture; code modules under src/.

| Upstream feature | Evidence reference | Docs evidence | Behavior notes / observed behavior | Our implementation status | Tests needed | Docs page (our path) | Acceptance checklist |
|---|---|---|---|---|---|---|---|
| Gateway control plane (WS) | README.md; src\gateway\server.ts | gateway/index.md — “Gateway” | Control plane for sessions/tools/web UI | Not started | Unit + E2E | docs/core/gateway.md | Gateway WS starts; routes sessions/tools; auth required by default |
| CLI (openclaw …) | src\entry.ts; src\cli\program\command-registry.ts; README.md | start/wizard.md — onboarding | CLI commands + onboarding wizard | Not started | CLI smoke | docs/reference/cli.md | CLI runs; onboard + gateway + status + message send |
| Onboarding wizard | README.md; src\wizard\ | start/onboarding.md — onboarding | Guided setup | Not started | E2E wizard | docs/getting-started/onboarding.md | Onboard guides config + channels + skills |
| Control UI / Web UI | README.md; docs.json nav; ui/ | web/control-ui.md | Web control surface | Not started | E2E UI | docs/guides/mission-control.md | UI loads; auth; shows status + navigation |
| WebChat surface | README.md; docs.json (web/webchat) | web/webchat.md | Web chat UI | Not started | E2E UI | docs/guides/webchat.md | WebChat can send/receive messages |
| Agents runtime | src\agents\; concepts/agent | concepts/agent.md | Tool‑calling agent runtime | Not started | Unit + E2E | docs/core/agents.md | Agent runs; tools callable; responses routed |
| Sessions | src\sessions\; concepts/session | concepts/session.md | Session model + pruning | Not started | Unit + E2E | docs/core/sessions.md | Session create/update/archival + logs |
| Memory system | src\memory\; concepts/memory; transcript | concepts/memory.md | Markdown + index | Not started | Unit | docs/core/memory.md | Markdown canonical + sqlite index + search |
| Heartbeat | transcript; automation/cron-vs-heartbeat | gateway/heartbeat.md | Scheduled proactive loop | Not started | Unit + E2E | docs/core/heartbeat.md | HEARTBEAT_OK suppression + schedule |
| Skills system | docs/tools/skills; skills/ | tools/skills.md | Skills install + permissions | Not started | Unit + E2E | docs/guides/skills.md | SKILL.md parsed; gating; watch reload |
| Cron / Automations | src\cron\; docs automation/cron-jobs | automation/cron-jobs.md | Scheduling + reminders | Not started | Unit + E2E | docs/guides/automations.md | at/every/cron + main/isolated execution |
| Browser tool | src\browser\; docs/tools/browser | tools/browser.md | CDP control | Not started | E2E | docs/guides/browser-tool.md | Snapshot + actions + uploads |
| Canvas + A2UI | src\canvas-host\; platforms/mac/canvas | platforms/mac/canvas.md | Agent‑driven UI | Not started | E2E | docs/guides/canvas.md | A2UI v0.8 + single panel + gating |
| Nodes (camera/screen/location) | src\node-host\; docs/nodes | nodes/index.md | Device control | Not started | E2E | docs/guides/nodes.md | camera snap/clip + screen record + location |
| Channels: WhatsApp | docs/channels/whatsapp; src\whatsapp\ | channels/whatsapp.md | Adapter | Not started | E2E | docs/channels/whatsapp.md | Pairing; chunking; groups isolated |
| Channels: Telegram | docs/channels/telegram; src\telegram\ | channels/telegram.md | Adapter | Not started | E2E | docs/channels/telegram.md | Pairing; topics; deterministic routing |
| Channels: Slack | docs/channels/slack; src\slack\ | channels/slack.md | Adapter | Not started | E2E | docs/channels/slack.md | DM policy + thread sessions |
| Channels: Discord | docs/channels/discord; src\discord\ | channels/discord.md | Adapter | Not started | E2E | docs/channels/discord.md | Pairing + guild/channel allowlists |
| Channels: Google Chat | docs/channels/googlechat | channels/googlechat.md | Adapter | Not started | E2E | docs/channels/googlechat.md | Webhook auth + routing |
| Channels: Signal | docs/channels/signal; src\signal\ | channels/signal.md | Adapter | Not started | E2E | docs/channels/signal.md | signal-cli daemon + chunking |
| Channels: iMessage/BlueBubbles | docs/channels/imessage; docs/channels/bluebubbles | channels/imessage.md | Adapter | Not started | E2E | docs/channels/imessage.md | Webhook + password + pairing |
| Pairing & DM policy | README.md (pairing); docs/channels/pairing | channels/pairing.md | Pairing code + allowlist | Not started | Unit | docs/security/pairing.md | Pairing blocks unknown DMs until approved |
| Security model | docs/gateway/security; SECURITY.md | gateway/security/index.md | Permissions, sandbox | Not started | Unit | docs/security/overview.md | Audit + access control + prompt injection guidance |
| Configuration system | src\config\*; docs/gateway/configuration | gateway/configuration.md | JSON5 config + schema | Not started | Unit | docs/reference/config.md | Config load/validate + env overrides |
| Updates & maintenance | README.md; docs/install/updating | install/updating.md | update + doctor | Not started | CLI | docs/reference/maintenance.md | Update flow + doctor checks |
| Logging & diagnostics | docs/logging; src/logging.ts | logging.md | Structured logging | Not started | Unit | docs/reference/logging.md | Rolling logs + diagnostics |

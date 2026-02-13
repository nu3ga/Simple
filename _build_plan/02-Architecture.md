# 02-Architecture

## Evidence anchors
- Gateway WS control plane + tools list: README.md; docs.json (navigation); src/gateway/*
- CLI entry & command registry: src/entry.ts; src/cli/program/command-registry.ts
- Config schema: src/config/zod-schema.ts
- Transcript Magic 4: _evidence/transcript-insights.md

## Target architecture (local‑first, modular)
1) **Gateway Core (control plane)**
   - WS server + HTTP endpoints + auth + config reload.
   - Manages sessions, routing, tools, cron, audit logging.
   - Evidence: src/gateway/*; README Gateway description.
2) **Agent Runtime**
   - Processes messages, streams tool calls, and emits responses.
   - Evidence: src/agents/*; docs concepts/agent.
3) **Channel Adapter Layer**
   - WhatsApp/Telegram/Slack/Discord/etc. adapters.
   - Evidence: src/channels/*; README channels list; docs/channels/*.
4) **Skills System**
   - Safe install + permissions + sandbox; workspace skills.
   - Evidence: docs/tools/skills; skills/ folder; transcript.
5) **Memory System**
   - Markdown as canonical store; SQLite index for search.
   - Evidence: src/memory/*; transcript.
6) **Heartbeat System**
   - Scheduled proactive loop using heartbeat.md tasks.
   - Evidence: transcript; docs automation/cron-jobs.
7) **Automation/Cron**
   - Cron jobs + webhooks + wake events.
   - Evidence: src/cron/*; docs/automation/*.
8) **Tools**
   - Browser, canvas, nodes, sessions, messaging actions.
   - Evidence: README tools list; src/browser/*; src/canvas-host/*; src/node-host/*.
9) **UI (web-first)**
   - SPA served by Gateway on loopback by default; Control UI + WebChat; must match provided prototype.
   - Desktop shell deferred (optional thin launcher in Phase 2/3).
   - Evidence: docs/web/*; provided JSX prototype; ADR-0006.

## Layer separation & contracts
- **UI ↔ Gateway**: typed API contracts (WS + HTTP). API surface in 05-API-Contracts.md.
- **Gateway ↔ Agent**: runtime adapter (RPC/streaming). Must be deterministic and logged.
- **Gateway ↔ Channels**: inbound/outbound messaging with allowlists + pairing policies.
- **Skills ↔ Runtime**: permissioned tool execution + sandbox.

## Magic 4 core modules (first‑class)
- **Memory System**: Markdown canon + SQLite index.
- **Heartbeat System**: scheduled proactive loop.
- **Channel Adapter Layer**: multi‑platform routing.
- **Skills System**: safe install + provenance.

## Incremental build (vertical slice first)
- Implement gateway + UI + agent + memory + heartbeat + one skill + one automation + canvas + audit log.
- Then expand to full parity with upstream features.

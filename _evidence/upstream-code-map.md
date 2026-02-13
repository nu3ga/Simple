# Upstream Code Map (OpenClaw)

Sources: 
- Repo root listing: C:\Users\edgol\Desktop\openclaw-main\openclaw-main\
- Entry points: C:\Users\edgol\Desktop\openclaw-main\openclaw-main\openclaw.mjs; C:\Users\edgol\Desktop\openclaw-main\openclaw-main\src\entry.ts
- CLI command registry: C:\Users\edgol\Desktop\openclaw-main\openclaw-main\src\cli\program\command-registry.ts
- Gateway server: C:\Users\edgol\Desktop\openclaw-main\openclaw-main\src\gateway\server.ts (and server-* modules)
- UI app: C:\Users\edgol\Desktop\openclaw-main\openclaw-main\ui\

## Top-level folders (root)
- **apps/**: Native/desktop apps and platform clients (macOS/iOS/Android) and related build assets.
- **docs/**: Mintlify docs site source (docs.json + markdown pages).
- **extensions/**: Extension channels/integrations.
- **packages/**: Shared packages/libraries.
- **skills/**: Bundled skills and templates.
- **src/**: Primary TypeScript backend (gateway, channels, agents, tools, etc.).
- **ui/**: Web Control UI (Vite/React app).
- **test/**: Integration/e2e tests.

## Primary entry points
- **CLI binary wrapper**: openclaw.mjs → imports dist/entry.(m)js (build output).
- **TS entry**: src/entry.ts → CLI bootstrap; normalizes env/argv; routes to CLI runtime.

## Core runtime areas (src/)
- **gateway/**: WebSocket control plane, auth, session routing, tools invocation, cron, hooks, discovery, HTTP endpoints, and server lifecycle.
- **agents/**: Agent runtime logic (tool streaming, prompt/response flow).
- **sessions/**: Session persistence, threading, session tools.
- **memory/**: Memory indexing/search and memory file management.
- **channels/**: Channel adapter layer (WhatsApp/Telegram/Slack/Discord/Google Chat/Signal/iMessage/etc.).
- **browser/**: Browser tooling (CDP control, profiles, snapshots, actions).
- **canvas-host/**: Canvas host + A2UI integration.
- **nodes/** (node-host): Paired device control (camera, screen record, location, etc.).
- **plugins/** + **plugin-sdk/**: Plugin tooling + CLI integration.
- **security/**: Security checks, policies, sandboxing helpers.
- **cron/**: Scheduler and wake events.
- **config/**: JSON5 config parsing, schema validation, migration.
- **web/**: Web server / web control surfaces.
- **wizard/**: CLI onboarding wizard.

## Gateway data flow (high level)
1) **Channels → gateway**: inbound messages arrive via channel adapters (src/channels/*) and are routed to sessions/agents.
2) **Gateway → agent**: agent runtime processes messages, emits tool calls.
3) **Tools**: browser/canvas/nodes/cron/sessions tools invoked via gateway methods.
4) **Responses**: output routed back to channel adapters or control UI.

## UI (ui/)
- **ui/src**: React UI surfaces for Mission Control / settings / agents / tasks / skills / channels.
- **ui/public + index.html**: static assets and entry HTML.

## Evidence highlights
- CLI flow and env normalization: src/entry.ts
- CLI command registry and subcommands: src/cli/program/command-registry.ts
- Config file paths + env overrides: src/config/paths.ts
- Config schema: src/config/zod-schema.ts

## Docs → Code mapping (behavior locations)
- **Security audit**: CLI command routing likely under src/commands or src/security (doc: gateway/security/index.md). If missing, flag.
- **DM pairing**: src/pairing/* and channel adapters in src/channels/* (doc: channels/pairing.md).
- **Gateway auth + control UI**: src/gateway/auth.ts, src/gateway/control-ui.ts (doc: gateway/security/index.md).
- **Cron jobs**: src/cron/* and src/gateway/server-cron.ts (doc: automation/cron-jobs.md).
- **Heartbeat**: src/gateway/heartbeat.ts (doc: gateway/heartbeat.md).
- **Skills**: skills/ and src/plugins + src/agents for loader (doc: tools/skills.md, tools/skills-config.md).
- **Channels**: per-provider modules under src/<channel> and src/channels/* (docs: channels/*).
- **Canvas/A2UI**: src/canvas-host/* + apps/macos (doc: platforms/mac/canvas.md).
- **Web UI/WebChat**: ui/ + src/web/* (docs: web/*).

If any doc-described behavior is not found in code during implementation, flag explicitly in parity notes.

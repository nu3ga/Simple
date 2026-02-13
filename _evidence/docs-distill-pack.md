# Build‑Relevant Distillation Pack (Docs → Parity Requirements)

Source of evidence: C:\Users\edgol\Desktop\simple\_evidence\upstream-docs-notes.md (path + heading lines).

---

## A) Security & Privacy Center

**What it is**
- Security model and operational hardening for OpenClaw: access control, pairing, command auth, network exposure, logs, and incident response (docs: `gateway\security\index.md` — “Security 🔒”).

**Must‑have behaviors (with evidence)**
- Provide a **security audit** command and UI path to run it and view findings (docs: `gateway\security\index.md` — “Quick check: `openclaw security audit`”; “What the audit checks”).
- Enforce **DM access policy** before processing messages; default to pairing or allowlist gating (docs: `gateway\security\index.md` — “DM access model (pairing / allowlist / open / disabled)”).
- Support **command authorization** bound to channel allowlists and access groups (docs: `gateway\security\index.md` — “Command authorization model”).
- Treat **Control UI** auth as secure‑context only; insecure auth requires explicit downgrade flag (docs: `gateway\security\index.md` — “Control UI over HTTP”).
- Expose **trusted proxies** configuration for reverse proxy deployments (docs: `gateway\security\index.md` — “Reverse Proxy Configuration”).
- **Gateway auth required by default**; fail‑closed without token/password (docs: `gateway\security\index.md` — “Lock down the Gateway WebSocket (local auth)”).
- **Session logs on disk** with explicit warning that disk access is trust boundary (docs: `gateway\security\index.md` — “Local session logs live on disk”).
- **Prompt injection** is first‑class risk; treat all untrusted content as adversarial, not just public DMs (docs: `gateway\security\index.md` — “Prompt injection (what it is, why it matters)” + “does not require public DMs”).
- **Plugins run in‑process** and must be treated as trusted code (docs: `gateway\security\index.md` — “Plugins/extensions: Plugins run in‑process”).
- **Node execution** (system.run) is remote code execution and must be gated (docs: `gateway\security\index.md` — “Node execution (system.run)”).

**Default settings + safe defaults (explicit)**
- DM policy defaults to **pairing** (docs: `gateway\security\index.md` — “DM access model (pairing / allowlist / open / disabled)”).
- Gateway auth **required by default**; no token → refuse WS connections (docs: `gateway\security\index.md` — “Lock down the Gateway WebSocket (local auth)”).
- Control UI requires **secure context**; `gateway.controlUi.allowInsecureAuth` is a downgrade (docs: `gateway\security\index.md` — “Control UI over HTTP”).

**Key UI surfaces/screens (our IA)**
- Security Center
- Settings (Security/Network)
- Channel settings (DM policy + allowlists)
- Audit Log viewer

**Config/CLI/env hooks**
- CLI: `openclaw security audit` (docs: `gateway\security\index.md`).
- Config: `gateway.controlUi.allowInsecureAuth`, `gateway.trustedProxies` (docs: `gateway\security\index.md`).
- Config: DM policies on channels (docs: `gateway\security\index.md`; `channels\pairing.md`).

**Error states + troubleshooting patterns**
- “Gateway WebSocket auth missing” → fail‑closed until token configured (docs: `gateway\security\index.md` — “Lock down the Gateway WebSocket”).
- “Control UI insecure context” → require HTTPS/localhost or explicit insecure auth flag (docs: `gateway\security\index.md` — “Control UI over HTTP”).
- “Disk permissions too open” → warn/repair during audit (docs: `gateway\security\index.md` — “File permissions”).

**Security/permissions implications**
- Pairing and allowlists are **owner approval gates** for DMs and devices (docs: `channels\pairing.md`).
- Commands and directives only for authorized senders; access groups + allowlists (docs: `gateway\security\index.md`).
- Audit must capture inbound access, tool blast radius, network exposure, browser control exposure (docs: `gateway\security\index.md` — “What the audit checks”).

**Acceptance checklist (parity)**
- [ ] Security audit exists and reports at least inbound access, tool blast radius, network exposure, browser control exposure.
- [ ] Default DM policy is pairing; unknown senders are blocked until approval.
- [ ] Gateway WS auth fails closed without token.
- [ ] Control UI requires secure context unless explicit insecure override.
- [ ] Audit log records security‑relevant actions (pairing approvals, permission grants).

---

## B) Gateway / Control Plane

**What it is**
- The WS control plane that routes sessions, tools, web surfaces, cron, and webhooks (docs: `gateway\index.md` — “Gateway” overview).

**Must‑have behaviors**
- Gateway runs cron **inside** the process; cron jobs persist on disk (docs: `automation\cron-jobs.md` — “TL;DR”).
- Cron supports **main session** (systemEvent) and **isolated** agent runs with delivery (docs: `automation\cron-jobs.md` — “Main vs isolated execution”).
- Heartbeat runs in main session with **HEARTBEAT_OK** suppression (docs: `automation\cron-vs-heartbeat.md` — “Heartbeat advantages”).
- Webhooks/hook system supports discovery and execution (docs: `automation\hooks.md` — “Hooks: … event-driven system”).
- Gateway exposes health/status checks (docs: `gateway\health.md`).
- Gateway stores session transcripts on disk (docs: `gateway\security\index.md` — “Local session logs live on disk”).

**Default settings + safe defaults**
- Cron enabled unless `cron.enabled=false` or `OPENCLAW_SKIP_CRON` (docs: `automation\cron-jobs.md` — “Configuration: Disable cron entirely”).
- Heartbeat default interval 30 min (docs: `automation\cron-vs-heartbeat.md` — “Heartbeat … default: 30 min”).
- Gateway binds local by default (implied throughout security hardening; see `gateway\security\index.md`).

**Key UI surfaces/screens (our IA)**
- Mission Control (Gateway status)
- Tasks & Automations
- Settings (Gateway, Cron, Heartbeat)
- Logs/Diagnostics

**Config/CLI/env hooks**
- CLI: `openclaw cron add/edit/run/runs` (docs: `automation\cron-jobs.md` — “CLI quickstart”).
- Config: `cron.enabled`, `cron.store` (docs: `automation\cron-jobs.md`).
- CLI: `openclaw health`, `openclaw status` (docs: `gateway\health.md`).

**Error states + troubleshooting patterns**
- Cron “nothing runs” → cron disabled, gateway not running, timezone mismatch (docs: `automation\cron-jobs.md` — Troubleshooting “Nothing runs”).
- Cron recurring job delays after failures → exponential backoff (docs: `automation\cron-jobs.md` — troubleshooting “recurring job keeps delaying”).
- Telegram cron delivery wrong place → use `-100…:topic:<id>` (docs: `automation\cron-jobs.md` — troubleshooting “Telegram delivers to the wrong place”).

**Security/permissions implications**
- Cron jobs can deliver directly; ensure explicit approval when scheduling risky tasks (docs: `automation\cron-jobs.md` — delivery and session types).
- Hook endpoints must be protected; use dedicated hook tokens and keep off public networks (docs: `automation\webhook.md` / `automation\hooks.md` + security note in `automation\webhook.md` from notes).

**Acceptance checklist (parity)**
- [ ] Cron jobs persist at `~/.openclaw/cron/jobs.json` and restore on restart.
- [ ] Supports main vs isolated session cron with delivery controls.
- [ ] Heartbeat obeys HEARTBEAT_OK suppression.
- [ ] Health/status endpoints available and surface diagnostics.

---

## C) Skills / Extensions

**What it is**
- AgentSkills‑compatible skill folders with install/gating; optional registry (ClawHub) (docs: `tools\skills.md` — “Skills (OpenClaw)”).

**Must‑have behaviors**
- Load skills from **three locations** with precedence (docs: `tools\skills.md` — “Locations and precedence”).
- Support **per‑agent workspaces**; skills are per agent (docs: `tools\skills.md` — “Per-agent vs shared skills”).
- **Skill format** uses `SKILL.md` with YAML frontmatter (docs: `tools\skills.md` — “Format (AgentSkills + Pi-compatible)”).
- **Load‑time filters** based on metadata (docs: `tools\skills.md` — “Gating (load-time filters)”).
- **Watcher** reloads skills on change (docs: `tools\skills.md` — “Skills watcher (auto-refresh)”; `tools\skills-config.md` — `load.watch`).
- **ClawHub** registry integration for install/update (docs: `tools\skills.md` — “ClawHub (install + sync)”).

**Default settings + safe defaults**
- Skills config under `skills` in `openclaw.json` (docs: `tools\skills-config.md` — “Skills Config”).
- `skills.load.watch` default **true** (docs: `tools\skills-config.md` — “Fields”).

**Key UI surfaces/screens**
- Skills
- Security Center (skill permissions)
- Settings (skills config)

**Config/CLI/env hooks**
- Config: `skills.allowBundled`, `skills.load.*`, `skills.entries.*` (docs: `tools\skills-config.md`).
- Plugin skills via `openclaw.plugin.json` (docs: `tools\skills.md` — “Plugins + skills”).

**Error states + troubleshooting patterns**
- “Skill not loaded” → metadata gating or missing required binaries (docs: `tools\skills.md` — “Gating (load-time filters)”).
- “Skill changes not visible” → watcher disabled or snapshot is session‑scoped (docs: `tools\skills.md` — “Session snapshot (performance)”; “Skills watcher”).

**Security/permissions implications**
- Third‑party skills are **untrusted**; read before enabling; sandbox recommended (docs: `tools\skills.md` — “Security notes”).
- `skills.entries.*.env/apiKey` inject secrets into **host process** (not sandbox) (docs: `tools\skills.md` — “Security notes”).

**Acceptance checklist**
- [ ] Skill loader honors bundled/managed/workspace precedence.
- [ ] SKILL.md frontmatter parsed; metadata gating enforced.
- [ ] Skill watcher refreshes snapshot; changes applied on new session.
- [ ] ClawHub install/update flow exists (parity).

---

## D) Channels & Integrations

**What it is**
- Channel adapters with DM pairing, routing rules, and session/thread behavior (docs: `channels\index.md`; `channels\pairing.md`; `channels\group-messages.md`).

**Must‑have behaviors**
- **Pairing** blocks unknown DM senders until approved (docs: `channels\pairing.md` — “DM pairing”).
- **Pairing state** stored under `~/.openclaw/credentials/` (docs: `channels\pairing.md` — “Where the state lives”).
- **Thread/session behavior** is channel‑specific (docs: `channels\slack.md` — “Threading, sessions, and reply tags”; `channels\telegram.md` — “Runtime behavior”).
- **Group mention gating** where required (docs: `channels\troubleshooting.md` — “Notes: Group replies require a mention”).

**Default settings + safe defaults**
- DM policy defaults to **pairing** for channels that specify it (docs: `channels\zalo.md` — “Default: channels.zalo.dmPolicy = "pairing"”; `channels\irc.md` — “dmPolicy defaults to pairing”).

**Key UI surfaces/screens**
- Channels
- Security Center (DM policies / allowlists)
- Mission Control (channel health)

**Config/CLI/env hooks**
- CLI: `openclaw pairing list/approve <channel>` (docs: `channels\pairing.md`).
- Config: per‑channel `dmPolicy`, `allowFrom`, group policies (docs: `channels\pairing.md`; `channels\slack.md`; `channels\telegram.md`).

**Error states + troubleshooting patterns**
- WhatsApp: connected but no DM replies → pairing approval (docs: `channels\troubleshooting.md` — WhatsApp failure signatures).
- Telegram: `/start` but no reply flow → pairing approval (docs: `channels\troubleshooting.md` — Telegram failure signatures).
- Discord: bot online but no guild replies → allowlist/channel allow + intent verification (docs: `channels\troubleshooting.md`).
- Slack: socket mode connected but no responses → verify app/bot token (docs: `channels\troubleshooting.md`).
- iMessage/BlueBubbles: no inbound events → verify webhook/server reachability (docs: `channels\troubleshooting.md`).
- Signal: daemon reachable but bot silent → verify daemon URL/account (docs: `channels\troubleshooting.md`).
- Matrix: logged in but ignores room messages → check groupPolicy/allowlist (docs: `channels\troubleshooting.md`).

**Security/permissions implications**
- Pairing is explicit owner approval for DM access and devices (docs: `channels\pairing.md`).
- Channel configs can enable actions (reactions/polls) with explicit gates (docs: `channels\whatsapp.md` — “Action gates”).

**Acceptance checklist**
- [ ] Pairing flow blocks DM processing until approved; CLI to list/approve.
- [ ] Session/thread behavior per channel matches docs.
- [ ] Mention gating in groups where required.
- [ ] Channel troubleshooting error states surfaced in UI.

---

## E) Tasks & Automations

**What it is**
- Tasking and scheduling via cron + heartbeat; includes approval gates (docs: `automation\cron-jobs.md`; `automation\cron-vs-heartbeat.md`).

**Must‑have behaviors**
- Cron supports **at/every/cron** schedule kinds (docs: `automation\cron-jobs.md` — “Schedules”).
- **Main vs isolated** execution (docs: `automation\cron-jobs.md` — “Main vs isolated execution”).
- **Job storage** and **run history** on disk (docs: `automation\cron-jobs.md` — “Storage & history”).
- Heartbeat runs in main session with configurable checklist (docs: `automation\cron-vs-heartbeat.md`).

**Default settings + safe defaults**
- Cron runs in Gateway and persists; editing file requires gateway stopped (docs: `automation\cron-jobs.md` — “Where cron jobs are stored”).
- Heartbeat default 30 min (docs: `automation\cron-vs-heartbeat.md`).

**Key UI surfaces/screens**
- Tasks
- Automations
- Mission Control (automation status)

**Config/CLI/env hooks**
- CLI: `openclaw cron add/edit/run/runs` (docs: `automation\cron-jobs.md`).
- Config: `cron.store`, `cron.enabled` (docs: `automation\cron-jobs.md`).

**Error states + troubleshooting patterns**
- “Nothing runs” (cron disabled, gateway not running, timezone mismatch) (docs: `automation\cron-jobs.md` — Troubleshooting “Nothing runs”).
- “Recurring job keeps delaying” (backoff) (docs: `automation\cron-jobs.md`).
- “Telegram delivery wrong place” (use topic syntax) (docs: `automation\cron-jobs.md`).

**Security/permissions implications**
- Cron jobs can bypass main session; ensure approvals for risky actions.
- Heartbeat should suppress notifications when no action needed (docs: `automation\cron-vs-heartbeat.md`).

**Acceptance checklist**
- [ ] Cron supports at/every/cron with main/isolated execution.
- [ ] Job persistence and run history implemented.
- [ ] Heartbeat checklist with HEARTBEAT_OK suppression.
- [ ] Approval gates before risky automation actions.

---

## F) Canvas

**What it is**
- Agent‑controlled visual workspace rendered in macOS app via Canvas panel and A2UI (docs: `platforms\mac\canvas.md`).

**Must‑have behaviors**
- Canvas panel is **borderless/resizable**, remembers size/position, auto‑reloads local files (docs: `platforms\mac\canvas.md` — “Panel behavior”).
- Only **one Canvas** visible at a time; session switching (docs: `platforms\mac\canvas.md` — “Panel behavior”).
- Canvas API via Gateway WS; supports **A2UI v0.8** messages (docs: `platforms\mac\canvas.md` — “Agent API surface”; “A2UI commands”).
- External http(s) URLs allowed only on explicit navigation; local scheme blocks traversal (docs: `platforms\mac\canvas.md` — “Security notes”).

**Default settings + safe defaults**
- Local canvas content uses custom scheme (no loopback server) (docs: `platforms\mac\canvas.md` — “Security notes”).

**Key UI surfaces/screens**
- Canvas
- Mission Control (Canvas status/pinning)

**Config/CLI/env hooks**
- Canvas host advertised via Gateway (docs: `platforms\mac\canvas.md` — “Agent API surface”).

**Error states + troubleshooting patterns**
- “Canvas not showing” → Gateway not advertising host / incompatible versions (docs: `platforms\mac\canvas.md` — “A2UI in Canvas”; macOS version compatibility note in nearby docs).

**Security/permissions implications**
- Prevent directory traversal; only allow session‑root content (docs: `platforms\mac\canvas.md` — “Security notes”).

**Acceptance checklist**
- [ ] Canvas panel behavior matches docs (single panel, remember size/position, auto‑reload).
- [ ] A2UI v0.8 message handling supported.
- [ ] External URL navigation gated; local scheme traversal blocked.

---

## G) Getting Started + Troubleshooting

**What it is**
- Onboarding, setup steps, and common failure resolution (docs: `start\getting-started.md`, `start\onboarding.md`, `channels\troubleshooting.md`, `automation\troubleshooting.md`, `gateway\health.md`).

**Must‑have behaviors**
- Onboarding flow guides setup and channel pairing (docs: `start\onboarding.md` / `start\wizard.md`).
- Troubleshooting ladders for channels (docs: `channels\troubleshooting.md` — “Command ladder”).
- Gateway health/status commands for diagnostics (docs: `gateway\health.md`).

**Default settings + safe defaults**
- DM pairing by default; mention gating in groups (docs: `channels\troubleshooting.md` — “Notes: Group replies require a mention”).

**Key UI surfaces/screens**
- Getting Started
- Troubleshooting
- Mission Control / Status

**Config/CLI/env hooks**
- CLI: `openclaw onboard`, `openclaw status`, `openclaw health` (docs: `start\wizard.md`, `gateway\health.md`).

**Error states + troubleshooting patterns (explicit UI states)**
- Channels: WhatsApp/Telegram/Discord/Slack/iMessage/Signal/Matrix failures with fixes (docs: `channels\troubleshooting.md`).
- Cron: “Nothing runs”, backoff delays, Telegram delivery mismatch (docs: `automation\cron-jobs.md`).

**Security/permissions implications**
- Troubleshooting steps must not relax pairing/allowlist defaults without explicit warning (docs: `gateway\security\index.md`).

**Acceptance checklist**
- [ ] Getting Started guide covers install + first run + channel connect.
- [ ] Troubleshooting pages include channel failure signatures + fixes.
- [ ] Health/status diagnostics surfaced in UI.

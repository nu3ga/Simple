# ADR-0006: Web-first dashboard with optional desktop shell later

**Status:** Accepted
**Date:** 2026-02-13
**Owners:** Engineering / Security / Product
**Decision type:** Architecture / Delivery strategy

## Context
We are building a local-first “AI agent command center” inspired by OpenClaw: a local gateway/control plane, agent runtime, skills system, automations, channels, canvas surfaces, and a security/privacy center. We originally framed the product as a desktop app. However:
- The system’s “mission control” UI is fundamentally a control plane dashboard.
- Our development process benefits heavily from automated end-to-end testing and agent-driven interaction.
- A web UI served locally by the gateway is the simplest path to fast iteration and reliable CI.
- A desktop shell (Electron/Tauri/etc.) can be introduced later as a thin launcher and native integration layer without rewriting core UI or backend.

## Decision
**We will implement the UI as a web-first dashboard served by the local gateway (loopback by default).**
**We will defer a desktop shell to a later phase**, where it will be an optional wrapper that:
- starts/monitors the local gateway service,
- opens the local dashboard URL (e.g., `http://127.0.0.1:<port>`),
- adds native capabilities (tray, autostart, native notifications, file dialogs) without changing core architecture.

## Rationale
### Why web-first now
1. **Fast iteration** Hot reload + simpler build pipeline than packaging/signing a desktop app.
2. **Agent + CI testability** Web UI can be exercised reliably with Playwright in CI and by agent tooling.
3. **Single source of truth** The gateway serves both API and UI; version alignment is simpler (UI bundle ships with gateway).
4. **Incremental delivery** We can reach functional parity faster: auth/pairing → status → tasks/skills → canvas.

### Why desktop shell later
- Desktop packaging/updating/signing adds significant complexity.
- Desktop automation is possible but slower/harder than browser automation.
- The web dashboard still supports a premium UI/UX; desktop-native polish can be layered later.

## Consequences
### Positive
- Faster Phase 1 shipping (gateway auth + pairing + UI states + audit log).
- Clear path to robust E2E coverage (auth, pairing approvals, error states, workflows).
- Easier remote administration options later (if ever enabled) because the architecture is already web-capable.
- Desktop becomes an enhancement, not a blocker.

### Tradeoffs / Negative
- Web UI requires careful security hardening even when loopback-only.
- Some “native feel” features (tray, autostart, native notifications) are deferred.
- If we see later needs for deep OS integration, we must define a controlled bridge in the desktop shell.

## Security Considerations (Required Controls)
Even for loopback-only UI, the dashboard must be treated as security-sensitive.
**Default posture:** local-only (127.0.0.1) + auth required; deny-by-default on network exposure.
Implement these controls:
1. **Auth fails closed**
   - All API + WS endpoints require auth.
   - No anonymous access to control plane routes.
2. **CSRF & session strategy**
   - Prefer token-in-header auth for API calls (avoids cookie CSRF) OR use SameSite=strict cookies + CSRF tokens.
   - Document the chosen approach in the Security Model.
3. **CORS**
   - Default deny; only allow the dashboard origin.
   - No wildcard origins.
4. **Clickjacking protection**
   - `X-Frame-Options: DENY` and/or CSP `frame-ancestors 'none'`.
5. **CSP**
   - Strict CSP; no unsafe-eval, no inline scripts (or minimize and justify).
   - Restrict connect-src to loopback endpoints.
6. **Content sanitization**
   - Any markdown/HTML rendered from agents/skills/canvas must be sanitized.
   - Never execute arbitrary HTML/JS from skills or agent outputs.
7. **Secrets handling**
   - Secrets never appear in UI logs, never stored in plaintext, never embedded in URLs.
   - Redaction pipeline for logs and UI.
8. **Rate limiting / brute-force**
   - Rate-limit auth endpoints and pairing flows.
   - Lockouts or exponential backoff for repeated failures.
9. **Remote access (future)**
   - Disabled by default.
   - If enabled: explicit user opt-in, clear warnings, allowlist, strong auth, and recommended VPN/Tailscale-like approach.

## Implementation Notes
### Architectural shape
- Gateway serves:
  - REST/WS APIs for control plane
  - a bundled SPA (dashboard)
- Local default bind: `127.0.0.1`
- UI routes are client-side; gateway provides `/api/*` and `/ws` endpoints.

### Desktop shell (future Phase)
- Options: Electron or Tauri (choose later based on requirements).
- Shell responsibilities:
  - Start/stop gateway service
  - Show status (tray)
  - Open dashboard URL in window
  - Provide native integrations via a minimal, audited bridge

## Testing Implications
- Add **Playwright E2E** tests as first-class:
  - Gateway offline screen
  - Token mismatch / unauthorized → login/pairing prompt
  - Pairing request → approval → allowed channel
  - Audit log contains pairing events
- Keep unit + integration tests for auth middleware, pairing store, and API endpoints.

## Rollout Plan
1. Phase 1: web dashboard served by gateway; implement auth + pairing + audit + error states + docs.
2. Phase 2: complete feature parity.
3. Phase 3: introduce optional desktop shell for premium native features if/when needed.

## Alternatives Considered
1. **Desktop-first (Electron/Tauri)**
   - Pros: native UX, tray/autostart immediately
   - Cons: slower iteration; packaging/signing/update complexity; harder agent testing; more surface area early
2. **Separate web server for UI**
   - Pros: decoupled deployment
   - Cons: version drift risk; more configuration; undermines “single local control plane” simplicity
3. **Pure CLI + minimal UI**
   - Pros: fastest backend iteration
   - Cons: violates product requirements for premium mission control dashboard and user trust cues

## Decision Outcome
Proceed with **web-first dashboard served by the gateway**, loopback-only by default, with an **optional desktop shell later** as a thin wrapper and native enhancement layer.

# Project Bible

## Vision + non‑negotiables
Build a local‑first, safety‑first AI agent command center with a premium UX. Core operation must not require cloud services. Security (permissions, provenance, auditability) is mandatory. Docs ship with every feature.

## Canonical paths
- Upstream source: `C:\Users\edgol\Desktop\openclaw-main\openclaw-main`
- Prototype UI: `C:\Users\edgol\Desktop\simple\inputs\command_center_ui_prototype_previewable.jsx`
- Build plan: `C:\Users\edgol\Desktop\simple\_build_plan`
- Evidence binder: `C:\Users\edgol\Desktop\simple\_evidence`
- ADRs: `C:\Users\edgol\Desktop\simple\decisions`
- Docs: `C:\Users\edgol\Desktop\simple\docs`
- Inputs: `C:\Users\edgol\Desktop\simple\inputs`

## Architecture summary
Gateway (HTTP + WS) serves a loopback SPA, enforces auth, and exposes APIs. Skills are scanned/installed via static-only checks; permissions are granted explicitly and audited. State lives in `~/.openclaw` (config, audit JSONL, skills store). UI is served by gateway.

## Precedence rules
Permissions precedence: **workspace policy > agent policy > skill policy**. High‑impact scopes require explicit confirmation. Unsigned skills are labeled.

## Testing & release commands
- Unit/integration: `npm test`
- Typecheck: `npm run build`
- E2E (Playwright): `npm run test:e2e`

## Tooling / Optional integrations
- `memory_search` requires external API keys; not required for build/test; never block CI.

## Key docs (top 10)
1. `_build_plan/01-Parity-Matrix.md`
2. `_build_plan/01A-Docs-Parity-Matrix.md`
3. `_build_plan/02-Architecture.md`
4. `_build_plan/03-Security-Model.md`
5. `_build_plan/03A-Threat-Model.md`
6. `_build_plan/05-API-Contracts.md`
7. `_build_plan/06-UI-Implementation.md`
8. `_build_plan/10-Testing-QA.md`
9. `decisions/ADR-0006-web-first-dashboard.md`
10. `docs/index.md`

## Status
- Done: Phase 1 (gateway auth + pairing + hardened dashboard)
- In progress: Phase 2 (Skills safe install, Permissions UI, Audit UI)
- Next: Permissions UI polish + Audit UI page, then continue Phase 2 roadmap.

# Upstream CLI & Config Notes

Sources:
- README (CLI snippets): C:\Users\edgol\Desktop\openclaw-main\openclaw-main\README.md
- CLI entry & registry: C:\Users\edgol\Desktop\openclaw-main\openclaw-main\src\entry.ts; src\cli\program\command-registry.ts
- Config paths & env: C:\Users\edgol\Desktop\openclaw-main\openclaw-main\src\config\paths.ts
- Config schema: C:\Users\edgol\Desktop\openclaw-main\openclaw-main\src\config\zod-schema.ts

## CLI commands (observed)
- **openclaw onboard** — onboarding wizard (README; CLI registry uses registerOnboardCommand).
- **openclaw setup** — setup flow (registerSetupCommand).
- **openclaw configure** — configure flow (registerConfigureCommand).
- **openclaw config** — config CLI (registerConfigCli).
- **openclaw maintenance** — maintenance commands.
- **openclaw message** — message actions (send/broadcast).
- **openclaw memory** — memory commands (includes memory status route).
- **openclaw agent** — agent commands (includes agents list route).
- **openclaw status / health / sessions** — status/health/sessions commands.
- **openclaw browser** — browser CLI.
- **openclaw gateway** — gateway command (mentioned in README quick start).
- **openclaw update** — update flow (README; runCli rewrites --update to update).
- **openclaw doctor** — mentioned in README for safety checks.

## CLI behaviors
- CLI bootstrap normalizes env and Windows argv; can respawn Node with ExperimentalWarning disabled (src/entry.ts).
- Supports profile selection via CLI args in src/cli/profile.
- Command registry used to lazy‑load sub‑CLIs (src/cli/program/command-registry.ts).

## Config file & environment
- **Config file**: JSON5, default path `~/.openclaw/openclaw.json` (resolveCanonicalConfigPath / resolveConfigPathCandidate).
- **State dir**: `~/.openclaw` by default; can override with `OPENCLAW_STATE_DIR` or legacy `CLAWDBOT_STATE_DIR` (paths.ts).
- **Config path overrides**: `OPENCLAW_CONFIG_PATH` (or legacy `CLAWDBOT_CONFIG_PATH`).
- **OAuth storage**: `~/.openclaw/credentials/oauth.json` (paths.ts); override via `OPENCLAW_OAUTH_DIR`.
- **Gateway port**: default 18789; override via `OPENCLAW_GATEWAY_PORT` or config `gateway.port` (paths.ts).
- **Nix mode**: `OPENCLAW_NIX_MODE=1` (paths.ts) → no auto‑install, read‑only config assumptions.

## Config schema highlights (zod)
- Root schema: `OpenClawSchema` in `src/config/zod-schema.ts`.
- Areas include: `env`, `wizard`, `diagnostics`, `logging`, `gateway`, `channels`, `agents`, `memory`, `models`, `approvals`, `hooks`, `audio`, `bindings`, etc.
- Memory config includes backend selection (`builtin`/`qmd`), citations, qmd search config (zod-schema.ts).

## Evidence gaps
- Full CLI help output not captured (would require running `openclaw help`).
- Full schema list is large; only top-level structure referenced here.

# 10-Testing-QA

Evidence: upstream repo uses Vitest configs (vitest.*.ts in repo root) and tests in src/gateway/*.

## Test layers
- **Unit**: core services, config parsing, permissions, memory, heartbeat.
- **Integration**: gateway APIs, channel adapters, skills install.
- **E2E**: UI flows + vertical slice.

## Tooling
- Vitest for unit/integration.
- Playwright (or equivalent) for UI E2E.

## Definition of Done
- Tests added/updated for every feature.
- Include security regression tests for permissions and link safety.

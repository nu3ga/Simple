# ADR-0002: Config format is JSON5

## Status
Accepted

## Context
Upstream uses JSON5 config with canonical path in ~/.openclaw/openclaw.json.

## Decision
Use JSON5 for config for parity and comment support.

## Evidence
- src/config/paths.ts
- src/config/zod-schema.ts

## Consequences
- Config parser must accept comments/trailing commas.

# ADR-0003: Default DM Pairing + Explicit Permissions

## Status
Accepted

## Context
Upstream README emphasizes pairing for DMs and untrusted input handling.

## Decision
Default to DM pairing + explicit permissions for sensitive actions.

## Evidence
- README.md (security defaults)
- openclaw_github_page.html (security defaults section)

## Consequences
- All channel adapters must enforce pairing by default.

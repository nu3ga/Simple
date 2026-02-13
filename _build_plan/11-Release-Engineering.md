# 11-Release-Engineering

Evidence: README shows update channels; repo contains appcast.xml; release notes in CHANGELOG.md.

## Pipeline
- CI: lint + unit + integration + E2E.
- Build artifacts: gateway + UI + installers.
- Versioning aligned to upstream (YYYY.M.D).

## Release artifacts
- Changelog entry for every milestone.
- Signed release artifacts.

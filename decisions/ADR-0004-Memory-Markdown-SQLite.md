# ADR-0004: Memory = Markdown Canon + SQLite Index

## Status
Accepted

## Context
Transcript + upstream memory modules indicate markdown files as canonical storage with SQLite index for search.

## Decision
Use markdown files as source of truth; maintain SQLite index for retrieval.

## Evidence
- Transcript insights: _evidence/transcript-insights.md
- src/memory/*

## Consequences
- All memory writes update markdown + reindex.

---
phase: 06-provider-runtime-foundation
plan: 01
subsystem: infra
tags: [translation-runtime, provider-contract, registry, typescript, nodenext]

requires: []
provides:
  - Shared translation provider contract in `packages/translation-runtime/`
  - Registry helpers for registering, listing, and resolving translation providers
  - Transport-aware provider metadata and status helpers
affects: [06-02, anylang-adapters, future-http-api]

tech-stack:
  added: [@translate-tools/translation-runtime workspace package]
  patterns: [registry-driven provider contract, transport-aware metadata, normalized status helpers]

key-files:
  created:
    - packages/translation-runtime/package.json
    - packages/translation-runtime/src/index.ts
    - packages/translation-runtime/src/types.ts
    - packages/translation-runtime/src/registry.ts
    - packages/translation-runtime/src/provider-meta.ts
    - packages/translation-runtime/src/provider-status.ts
  modified: []

key-decisions:
  - "Translation provider ids are string-based and normalized through the shared runtime, not extension-local unions."
  - "Transport categories are explicit: `local-runtime`, `browser-direct`, and `http-api`."
  - "Provider metadata, setup requirements, and status creation live in the shared runtime package so later phases can reuse them."

patterns-established:
  - "Registry-first provider lookup: create one registry and resolve providers from it rather than hard-coding option lists."
  - "Metadata/status normalization: the registry and status helpers trim and normalize ids, labels, setup requirements, and timestamps."

requirements-completed: [PRV-01, PRV-02]

# Metrics
duration: 4m
completed: 2026-04-05
---

# Phase 6: Provider Runtime Foundation Summary

**Shared translation runtime package with transport-aware provider contract, registry, and status/meta helpers**

## Performance

- **Duration:** 4m
- **Started:** 2026-04-05T13:04:52Z
- **Completed:** 2026-04-05T13:07:58Z
- **Tasks:** 2
- **Files modified:** 6

## Accomplishments

- Created `packages/translation-runtime/` as the canonical home for translation provider abstractions.
- Added a translation-specific `TranslationProvider` contract with `translate`, optional `translateBatch`, transport categories, and shared context/status types.
- Added registry helpers and status/meta normalization helpers so later extension consumers can consume one shared runtime surface.

## Task Commits

Each task was committed atomically:

1. **Task 1 + Task 2: Shared translation runtime package** - `08f81b2` (`feat(06-01): add translation runtime package`)

**Plan metadata:** `08f81b2` (feat: add shared runtime package)

## Files Created/Modified

- `packages/translation-runtime/package.json` - Workspace package entry with export map for the new runtime package.
- `packages/translation-runtime/src/types.ts` - Canonical translation provider types, metadata, context, transport, and status shapes.
- `packages/translation-runtime/src/provider-meta.ts` - Helpers for creating normalized provider metadata and setup requirements.
- `packages/translation-runtime/src/provider-status.ts` - Helpers for building provider status objects from metadata and runtime state.
- `packages/translation-runtime/src/registry.ts` - Provider registry factory and lookup/list/register helpers.
- `packages/translation-runtime/src/index.ts` - Public exports for consumers of the shared runtime package.

## Decisions Made

- Kept the contract translation-specific instead of folding it into existing AI provider lifecycle types.
- Used a string-based provider id so future adapters can register without extending a fixed union.
- Kept remote execution out of scope for this wave and limited the package to shared contract, registry, metadata, and status helpers.

## Deviations from Plan

None - plan executed as specified.

## Issues Encountered

- TypeScript `nodenext` resolution required `.js` extensions in source imports. Updated the package source imports and re-ran compilation successfully.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- The shared runtime package is ready for Phase 6 Wave 2 migration work.
- Extension routing, settings, protocol, and summary code can now import a shared provider contract instead of defining their own source of truth.

---

_Phase: 06-provider-runtime-foundation_
_Completed: 2026-04-05_

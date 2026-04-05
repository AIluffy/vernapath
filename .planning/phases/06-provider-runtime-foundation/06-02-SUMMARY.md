---
phase: 06-provider-runtime-foundation
plan: 02
subsystem: extension-runtime
tags:
  [translation-runtime, provider-registry, extension-migration, offscreen, settings, diagnostics]

requires: [06-01]
provides:
  - Registry-backed translation provider identity and normalization in the extension runtime
  - Unified provider execution/status flow for `ollama`, `webllm`, and `wasm-nmt`
  - Dynamic runtime summary/provider option metadata derived from the shared translation runtime
affects: [phase-07, anylang-adapters, provider-diagnostics, fallback-routing]

tech-stack:
  added: []
  patterns:
    [
      adapter-backed provider registry,
      shared runtime contract consumption,
      transport-aware batch execution,
    ]

key-files:
  created: []
  modified:
    - packages/translation-runtime/src/types.ts
    - packages/translation-runtime/src/provider-status.ts
    - packages/translation-runtime/src/index.ts
    - apps/extension/src/lib/translation/providers/base.ts
    - apps/extension/src/lib/translation/providers/wasm-nmt.ts
    - apps/extension/src/lib/translation/provider-status.ts
    - apps/extension/src/lib/translation/router.ts
    - apps/extension/src/lib/translation/pipeline.ts
    - apps/extension/src/lib/messaging/protocol.ts
    - apps/extension/src/lib/messaging/offscreen-handlers.ts
    - apps/extension/src/lib/storage/settings.ts
    - apps/extension/src/lib/shared/runtime-summary.ts
    - apps/extension/src/lib/shared/provider-summary.ts

key-decisions:
  - "The extension now treats the shared translation runtime registry as the canonical provider source instead of hard-coded provider unions."
  - "Existing providers are wrapped behind a unified translation contract, while WebLLM and WASM NMT retain their runtime-specific lifecycle semantics."
  - "Batch/offscreen translation routing now keys off shared provider metadata and contract methods rather than provider-name-only execution branches."

patterns-established:
  - "Registry-backed settings normalization: preferred provider and priority order are normalized against registered runtime providers."
  - "Transport-aware execution: browser-direct providers and large batches route through offscreen batch execution without reintroducing fixed provider enums."

requirements-completed: [PRV-01, PRV-02, PRV-03]

# Metrics
duration: 19m
completed: 2026-04-05
---

# Phase 6: Provider Runtime Foundation Summary

**Extension runtime migrated onto the shared translation provider contract with preserved fallback behavior**

## Performance

- **Duration:** 19m
- **Started:** 2026-04-05T13:08:00Z
- **Completed:** 2026-04-05T13:27:00Z
- **Tasks:** 2
- **Files modified:** 13

## Accomplishments

- Replaced extension-local provider identity assumptions with a shared registry-backed translation runtime bridge in `translation/providers/base.ts`.
- Migrated provider status, routing, settings normalization, runtime summary options, and offscreen/pipeline execution to consume shared provider metadata and contract methods.
- Kept `ollama`, `webllm`, and `wasm-nmt` behavior intact while normalizing lifecycle/status and batch execution behind the shared runtime.

## Task Commits

Each task was committed atomically:

1. **Task 1 + Task 2: Extension migration onto the shared translation runtime** - `140079b` (`feat(06-02): migrate extension to translation runtime`)

## Files Created/Modified

- `apps/extension/src/lib/translation/providers/base.ts` - Added the extension-facing bridge to the shared translation runtime, registry-backed lookup helpers, and AI-provider adapters.
- `apps/extension/src/lib/translation/provider-status.ts` - Switched managed provider status/initialize/warmup/translate flows to the shared provider contract.
- `apps/extension/src/lib/translation/router.ts` - Derived default provider priority and pair support from registered providers instead of fixed provider-only branches.
- `apps/extension/src/lib/translation/pipeline.ts` - Replaced AI-vs-WASM execution branching with shared provider execution helpers and transport-aware offscreen batching.
- `apps/extension/src/lib/messaging/protocol.ts` - Generalized offscreen provider task payloads/results to use `TranslationProviderId`.
- `apps/extension/src/lib/messaging/offscreen-handlers.ts` - Normalized provider task and batch translation execution through the shared provider contract.
- `apps/extension/src/lib/storage/settings.ts` - Moved provider normalization and default priority order to registered-provider helpers.
- `apps/extension/src/lib/shared/runtime-summary.ts` - Derived fallback/provider option lists from registered providers.
- `apps/extension/src/lib/shared/provider-summary.ts` - Updated custom native-provider status shape to match the expanded shared runtime status contract.
- `apps/extension/src/lib/translation/providers/wasm-nmt.ts` - Added shared runtime metadata and batch execution support for the WASM adapter.
- `packages/translation-runtime/src/types.ts`, `packages/translation-runtime/src/provider-status.ts`, `packages/translation-runtime/src/index.ts` - Extended shared runtime state coverage to support existing extension provider semantics cleanly.

## Decisions Made

- Kept the registry bridge in `base.ts` so later phases can introduce new adapters without rewriting extension consumers again.
- Preserved WebLLM-specific offscreen handling where necessary, but routed generic batch execution through the provider contract.
- Expanded the shared runtime state enum to include `initializing`, `offline`, and `unsupported` so current provider diagnostics remain truthful after migration.

## Deviations from Plan

- Extended the shared runtime package slightly beyond the original Wave 1 shape by adding missing provider states needed to preserve existing extension diagnostics semantics.

## Issues Encountered

- The first registry bridge made `TranslationLanguagePair` collapse to `never` through an overly clever inferred alias. Replaced it with a direct shared-type alias and re-ran checks successfully.
- Runtime-summary option filtering could not reuse the string-only `filterRuntimeProviderIds` helper directly on `{value,label}` objects. Switched to provider-level filtering before mapping options.

## User Setup Required

None - no external service or credential changes were introduced.

## Next Phase Readiness

- Phase 7 can now attach `anylang` providers to the shared runtime without reopening settings, protocol, router, or summary contracts.
- The extension runtime is ready for transport-aware provider adapters and scheduler-backed batching work.

---

_Phase: 06-provider-runtime-foundation_
_Completed: 2026-04-05_

---
phase: 07-anylang-adapter-integration
plan: 01
subsystem: extension-runtime
tags: [anylang, translation-routing, transport-policy, extension, remote-providers]

requires: [06-01, 06-02]
provides:
  - Project-owned `anylang` adapter toolkit under the extension runtime
  - Transport-aware provider metadata for supported and recommended transports
  - Safe-by-default routing and enablement gates for remote-capable adapters
affects: [07-02, phase-08, provider-settings, diagnostics]

tech-stack:
  added: [anylang]
  patterns: [adapter-factory providers, transport-policy gating, metadata-driven default enablement]

key-files:
  created:
    - apps/extension/src/lib/translation/providers/anylang/base.ts
    - apps/extension/src/lib/translation/providers/anylang/fetcher.ts
    - apps/extension/src/lib/translation/providers/anylang/transport-policy.ts
  modified:
    - apps/extension/package.json
    - pnpm-workspace.yaml
    - pnpm-lock.yaml
    - packages/translation-runtime/src/types.ts
    - packages/translation-runtime/src/provider-meta.ts
    - apps/extension/src/lib/translation/providers/base.ts
    - apps/extension/src/lib/translation/provider-status.ts
    - apps/extension/src/lib/translation/router.ts

key-decisions:
  - "The extension owns an `anylang` adapter layer instead of letting individual translators leak package-specific contracts into routing code."
  - "Transport suitability is explicit and explainable before provider execution through `blocked-by-transport` and `setup-required` route reasons."
  - "Remote-capable adapters can stay registered yet disabled by default by deriving enablement from provider metadata rather than registration alone."

patterns-established:
  - "Curated adapter factory: provider registration passes through `createAnylangTranslationProvider(...)` so later translators share normalization and batch hooks."
  - "Transport-policy first routing: remote adapters explain missing base URLs or browser-runtime restrictions before selection."

requirements-completed: [TRN-01, TRN-02]

# Metrics
duration: 11m
completed: 2026-04-05
---

# Phase 7 Plan 1: AnyLang Adapter Integration Summary

**Project-owned `anylang` adapter toolkit with transport-aware routing and safe default enablement for remote translators**

## Performance

- **Duration:** 11m
- **Started:** 2026-04-05T14:09:04Z
- **Completed:** 2026-04-05T14:20:28Z
- **Tasks:** 2
- **Files modified:** 11

## Accomplishments

- Added the `anylang` dependency and a reusable adapter toolkit with a provider factory, transport-aware fetcher bridge, and transport-policy helper.
- Extended shared translation metadata so providers can advertise `supportedTransports` and `recommendedTransport` without changing the runtime contract again.
- Made provider routing and enablement understand transport/setup gating so experimental or credentialed remote adapters stay registered without becoming active by default.

## Task Commits

Each task was committed atomically:

1. **Task 1: Add the `anylang` dependency and create the reusable adapter toolkit** - `45cdcb8` (`chore(07-01): add anylang adapter foundation`)
2. **Task 2: Make routing and enablement transport-aware before any curated provider is registered** - `c8d6625` (`feat(07-01): add transport-aware provider gating`)

## Files Created/Modified

- `apps/extension/src/lib/translation/providers/anylang/base.ts` - Added the shared `anylang` provider factory, capability helpers, and language normalization.
- `apps/extension/src/lib/translation/providers/anylang/fetcher.ts` - Added the transport-aware fetcher bridge for `browser-direct` and `http-api` execution paths.
- `apps/extension/src/lib/translation/providers/anylang/transport-policy.ts` - Added transport/setup allow-deny evaluation with route-ready reason codes.
- `packages/translation-runtime/src/types.ts` - Extended provider metadata with supported and recommended transport fields.
- `packages/translation-runtime/src/provider-meta.ts` - Normalized the new transport metadata on shared provider registration input.
- `apps/extension/src/lib/translation/providers/base.ts` - Added transport/setup route reason codes and helper exports for future curated adapters.
- `apps/extension/src/lib/translation/provider-status.ts` - Derived provider enablement defaults from metadata without disturbing `webllm` and `wasm-nmt` switches.
- `apps/extension/src/lib/translation/router.ts` - Enforced transport-aware provider gating and selection reasons for `anylang` adapters.
- `apps/extension/package.json`, `pnpm-workspace.yaml`, `pnpm-lock.yaml` - Added and locked the `anylang` dependency through the repo toolchain.

## Decisions Made

- Kept the adapter boundary inside the extension so later curated providers can share one project-owned integration surface.
- Extended the shared translation runtime metadata instead of inventing extension-only transport flags.
- Preserved `Native First` behavior by making remote-capable adapters opt-in and explainable rather than auto-selected.

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

- The first `anylang` fetcher bridge used an overly loose generic response type and failed `vp run extension#check`. Tightened the fetcher signature to `FetcherResponseDataByTypeMap[T]` and re-ran verification successfully.

## User Setup Required

None - no external service configuration was introduced in this wave.

## Next Phase Readiness

- Wave 2 can now register curated `anylang` providers on top of a stable adapter factory, transport policy, and metadata contract.
- The runtime is ready for scheduler-backed batch execution without reopening router or provider-enablement semantics.

---

_Phase: 07-anylang-adapter-integration_
_Completed: 2026-04-05_

---
phase: 05-diagnostics-and-hardening
plan: 01
subsystem: infra
tags: [diagnostics, webllm, dashboard, browser-target, runtime-summary]
requires:
  - phase: 04-translation-routing-upgrade
    provides: truthful provider routing reasons and downgrade-safe traces
provides:
  - richer WebLLM runtime diagnostics contract
  - browser capability explanation for WebLLM constraints
  - dashboard visibility for host, transport, cache, and route context
affects: [05-02, startup-dashboard, provider-summary, runtime-summary]
tech-stack:
  added: []
  patterns: [shared-diagnostics-contract, explain-constraints-not-just-state]
key-files:
  created: []
  modified:
    - apps/extension/src/lib/browser/target.ts
    - apps/extension/src/lib/shared/provider-summary.ts
    - apps/extension/src/lib/shared/runtime-summary.ts
    - apps/extension/src/components/dashboard/StartupDashboard.svelte
key-decisions:
  - "Diagnostics stay inside the existing shared runtime summary instead of introducing a new diagnostics subsystem or a dedicated UI surface."
  - "Browser capability notes explain likely WebLLM constraints without implying that WebGPU or Chromium support guarantees a successful model run."
patterns-established:
  - "Provider cards and runtime summary should explain why a provider is in its current state, not only report the state label."
  - "WebLLM diagnostics should be visible from existing dashboard surfaces so popup, options, and sidepanel stay aligned on the same truth."
requirements-completed: [OBS-01]
duration: 11min
completed: 2026-03-29
---

# Phase 05-01: Diagnostics Contract Summary

**Shared WebLLM diagnostics now explain host, transport, cache reuse, browser constraints, and current-page selection context from the existing dashboard surfaces**

## Performance

- **Duration:** 11 min
- **Started:** 2026-03-29T05:17:00Z
- **Completed:** 2026-03-29T05:28:00Z
- **Tasks:** 2
- **Files modified:** 4

## Accomplishments

- Extended the shared runtime summary so current-page diagnostics now include the active provider selection reason instead of only the provider id.
- Added a focused `webllmDiagnostics` snapshot with model, state, host, transport, load source, host-check time, lifecycle milestones, last error, and hardware hints.
- Refined browser-target capability reporting with explanatory notes for browser family and likely WebLLM constraints.
- Surfaced the new diagnostics in the existing dashboard so options and sidepanel users can see host/cache/browser context without leaving the shared runtime summary path.

## Task Commits

This wave landed as one implementation commit because the new diagnostics contract and dashboard visibility need to stay in sync:

1. **Task 1 + Task 2: Expand WebLLM diagnostics contract and dashboard visibility** - `ad6b353` (feat)

## Files Created/Modified

- `apps/extension/src/lib/browser/target.ts` - Adds browser and WebLLM constraint notes to the shared capability snapshot.
- `apps/extension/src/lib/shared/provider-summary.ts` - Enriches WebLLM provider detail text with transport and storage-buffer diagnostics.
- `apps/extension/src/lib/shared/runtime-summary.ts` - Adds provider-selection reason and a dedicated `webllmDiagnostics` snapshot to the shared runtime summary.
- `apps/extension/src/components/dashboard/StartupDashboard.svelte` - Displays runtime note, browser capability notes, current-page selection reason, and WebLLM diagnostics.

## Decisions Made

- Kept storage changes out of this wave because the existing runtime state and tab session snapshots already contain the fields needed for the new diagnostics contract.
- Reused the existing dashboard instead of adding a new diagnostics surface, which keeps popup/options/sidepanel aligned on one shared summary source.

## Deviations from Plan

None.

## Issues Encountered

- Existing build warnings remain unchanged: browser externalization of Node `url` from `@mlc-ai/web-llm` and the large offscreen chunk warning still appear during `vp run extension#build`, but the build succeeds.

## User Setup Required

None.

## Next Phase Readiness

Wave `05-02` can now harden the release checklist and final verification language against the richer diagnostics surface that already exposes unsupported, degraded, cache-reused, and host-rebuild context.

---

_Phase: 05-diagnostics-and-hardening_
_Completed: 2026-03-29_

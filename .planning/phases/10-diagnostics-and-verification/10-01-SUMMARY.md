---
phase: 10-diagnostics-and-verification
plan: 01
subsystem: extension-runtime
tags: [route-trace, diagnostics, page-debug-panel, runtime-summary, translation-fallback]

requires: [09-02]
provides:
  - Bounded `latestRouteTrace` snapshots for provider routing and fallback execution
  - Trace-aware diagnostics in runtime summary and page debug panel
  - Restore/native/fallback session updates that keep route reasoning observable
affects: [10-02, phase-close-verification, release-readiness, provider-diagnostics]

tech-stack:
  added: []
  patterns:
    [
      bounded page-scoped route trace,
      summary-driven diagnostics enrichment,
      session-backed restore trace updates,
      trace-aware runtime metrics,
    ]

key-files:
  created:
    - apps/extension/src/lib/translation/route-trace.ts
  modified:
    - apps/extension/src/lib/translation/types.ts
    - apps/extension/src/lib/translation/router.ts
    - apps/extension/src/lib/translation/pipeline.ts
    - apps/extension/src/lib/runtime/session-state.ts
    - apps/extension/src/lib/shared/metrics.ts
    - apps/extension/src/lib/shared/runtime-summary.ts
    - apps/extension/src/lib/shared/page-debug-panel.ts
    - apps/extension/src/lib/messaging/protocol.ts
    - apps/extension/src/lib/messaging/tab-language-runtime.ts
    - apps/extension/src/lib/messaging/background-handlers.ts
    - apps/extension/src/entrypoints/page-language.content/ui/DebugPanelLauncher.svelte

key-decisions:
  - "Observability stays on the existing diagnostics surfaces; the runtime now promotes a bounded `latestRouteTrace` instead of inventing a second debug product."
  - "Route reasoning includes provider attempts, skip reasons, selected transport, cache/batch participation, and restore/native outcomes in one session-backed snapshot."
  - "Restore transitions update the same trace model so fallback replacement and restore-original are visible instead of being implied only by UI state."

patterns-established:
  - "Latest route trace: routing and pipeline output now collapse into one per-tab trace object rather than scattered freeform reason strings."
  - "Trace-aware summaries: both runtime summary and page debug snapshots surface the same structured route explanation."

requirements-completed: [OBS-01]

# Metrics
duration: 2026-04-06
completed: 2026-04-06
---

# Phase 10 Plan 1: Diagnostics and Verification Summary

**Bounded route traces, trace-aware runtime metrics, and richer page diagnostics for provider/transport decisions**

## Accomplishments

- Added `latestRouteTrace` as the canonical per-tab explanation model for provider routing and fallback execution.
- Promoted route attempts, selected transport, cache/batch behavior, and restore/native outcomes into session state and runtime metrics.
- Exposed the trace through existing diagnostics surfaces, including the page debug panel UI.

## Verification

- `vp run extension#check`
- `vp run extension#build`
- `npx @sveltejs/mcp svelte-autofixer /Users/zhangxueai/Projects/idea/translate/apps/extension/src/entrypoints/page-language.content/ui/DebugPanelLauncher.svelte --svelte-version 5`

## Files Created/Modified

- `apps/extension/src/lib/translation/route-trace.ts` - Added shared cloning, restore/native trace helpers, and human-readable trace summaries.
- `apps/extension/src/lib/translation/types.ts` - Added `LatestRouteTrace` and trace-aware translation result structures.
- `apps/extension/src/lib/translation/router.ts` - Extended provider attempts with transport-aware trace data.
- `apps/extension/src/lib/translation/pipeline.ts` - Built route traces from route selection, fast fallback, cache/batch use, and DOM translation outcomes.
- `apps/extension/src/lib/runtime/session-state.ts` - Persisted `latestRouteTrace` per tab session.
- `apps/extension/src/lib/shared/metrics.ts` - Added bounded recent route-trace snapshots in metrics storage.
- `apps/extension/src/lib/shared/runtime-summary.ts` - Surfaced `latestRouteTrace` and upgraded verification highlights to use the structured trace.
- `apps/extension/src/lib/shared/page-debug-panel.ts` - Added latest-trace payload support and used trace summaries in runtime stage details.
- `apps/extension/src/lib/messaging/protocol.ts` - Extended page debug payload typing for the route trace.
- `apps/extension/src/lib/messaging/tab-language-runtime.ts` and `apps/extension/src/lib/messaging/background-handlers.ts` - Kept restore/native/fallback session updates trace-aware.
- `apps/extension/src/entrypoints/page-language.content/ui/DebugPanelLauncher.svelte` - Rendered selected provider, transport, outcome, DOM state, and provider attempts in the diagnostics tab.

## Decisions Made

- Kept trace storage bounded to the latest page decision instead of building an unbounded event log.
- Reused the same trace model for native success, fallback success/failure, and restore transitions.
- Kept the primary user-facing diagnostics surface inside the existing page debug panel and runtime summary.

## Deviations from Plan

None. Plan 10-01 landed with one additional improvement: the page debug panel UI now renders the new trace directly instead of only carrying it in payload data.

## User Setup Required

None.

## Next Phase Readiness

- Wave 2 can reuse `route-trace.ts` as a stable seam for focused `vite-plus/test` coverage.
- Release-readiness diagnostics can now consume the same trace model instead of inferring provider behavior from coarse summary strings.

---

_Phase: 10-diagnostics-and-verification_
_Completed: 2026-04-06_

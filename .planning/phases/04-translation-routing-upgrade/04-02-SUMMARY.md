---
phase: 04-translation-routing-upgrade
plan: 02
subsystem: infra
tags: [translation, webllm, fallback, trace, offscreen]
requires:
  - phase: 04-01
    provides: guarded WebLLM routing policy and reason-coded attempt traces
provides:
  - translation-task-aware WebLLM execution
  - downgrade-safe fallback reason chain
  - background/session propagation for richer selection reasons
affects: [phase-05, translation-pipeline, background-handlers, runtime-session]
tech-stack:
  added: []
  patterns: [shared-translation-task-config, preserve-failure-chain]
key-files:
  created: []
  modified:
    - apps/extension/src/lib/messaging/offscreen-handlers.ts
    - apps/extension/src/lib/ai/runtime/webllm-offscreen-host.ts
    - apps/extension/src/lib/ai/use-cases/translation.ts
    - apps/extension/src/lib/translation/pipeline.ts
    - apps/extension/src/lib/messaging/background-handlers.ts
key-decisions:
  - "WebLLM translation now reuses the shared task-oriented AI contract instead of relying on a standalone prompt-only path."
  - "Fast fallback keeps both the primary failure reason and the fallback selection reason instead of collapsing them into one opaque string."
patterns-established:
  - "Route-policy truth has to survive into execution, not stop at router selection."
  - "Translation fallback should preserve a machine-readable reason chain that background/session consumers can still summarize."
requirements-completed: [ROUTE-01, ROUTE-02]
duration: 9min
completed: 2026-03-29
---

# Phase 04-02: Translation Execution and Trace Summary

**Shared translation-task execution for WebLLM with preserved primary-failure and fast-fallback traces**

## Performance

- **Duration:** 9 min
- **Started:** 2026-03-29T04:28:30Z
- **Completed:** 2026-03-29T04:37:51Z
- **Tasks:** 2
- **Files modified:** 5

## Accomplishments

- Moved WebLLM translation execution onto the shared translation task contract instead of a one-off prompt-only path.
- Prevented route-selected AI translation from silently re-falling-back inside the generic AI use case when the pipeline is supposed to own fast fallback.
- Preserved downgrade traces across pipeline failure and background/session propagation so the final selection reason stays truthful.

## Task Commits

This wave landed as one implementation commit because the shared translation-task path and the fallback-trace contract needed to stay aligned:

1. **Task 1 + Task 2: Integrate WebLLM translation execution with downgrade-safe traces** - `f253d94` (feat)

## Files Created/Modified

- `apps/extension/src/lib/messaging/offscreen-handlers.ts` - Routes WebLLM translation through a shared translation generation preset and disables hidden AI fallback at this layer.
- `apps/extension/src/lib/ai/runtime/webllm-offscreen-host.ts` - Applies translation-task defaults through the shared request-building path.
- `apps/extension/src/lib/ai/use-cases/translation.ts` - Allows callers to disable implicit provider fallback when the pipeline already owns downgrade behavior.
- `apps/extension/src/lib/translation/pipeline.ts` - Marks primary failure and fallback selection in attempted-provider traces.
- `apps/extension/src/lib/messaging/background-handlers.ts` - Preserves richer provider-selection reasons for runtime/session consumers.

## Decisions Made

- Kept the WebLLM translation system prompt lightweight, but made the contract explicit through `generation.kind: "translation"` so translation tuning now lives in the shared AI layer.
- Let the translation pipeline own fast fallback by adding an `allowFallback` option to the AI use case, rather than allowing nested hidden provider switches underneath route selection.

## Deviations from Plan

None.

## Issues Encountered

- Existing build warnings remain unchanged: browser externalization of Node `url` from `@mlc-ai/web-llm` and the large offscreen chunk warning still appear during `vp run extension#build`, but the build succeeds.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

Phase 4 is ready for verification: WebLLM translation is now policy-gated, execution respects the shared translation task contract, and downgrade traces remain visible in final results.
Phase 5 can build on this by surfacing more of the runtime/route reasoning in diagnostics and dashboard views.

---

_Phase: 04-translation-routing-upgrade_
_Completed: 2026-03-29_

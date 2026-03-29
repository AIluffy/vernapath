---
phase: 04-translation-routing-upgrade
plan: 01
subsystem: infra
tags: [translation, routing, webllm, policy, trace]
requires:
  - phase: 03-structured-inference-integration
    provides: task-oriented AI contract and truthful WebLLM runtime lifecycle
provides:
  - guarded WebLLM translation eligibility
  - policy-aware provider attempt traces
  - side-effect-free router status evaluation
affects: [04-02, translation-pipeline, provider-summary, diagnostics]
tech-stack:
  added: []
  patterns: [policy-before-execution, explicit route traces]
key-files:
  created: []
  modified:
    - apps/extension/src/lib/translation/router.ts
    - apps/extension/src/lib/translation/provider-status.ts
    - apps/extension/src/lib/translation/providers/base.ts
    - apps/extension/src/lib/translation/types.ts
key-decisions:
  - "WebLLM translation is now explicitly blocked in lite mode instead of being treated as a normal ready provider."
  - "Translation route traces now carry policy-oriented reason codes and stages so later fallback work can preserve a truthful reason chain."
patterns-established:
  - "Router policy should decide whether WebLLM is even eligible before translation execution begins."
  - "Translation routing must not trigger implicit provider warmup/initialization side effects just to answer a selection question."
requirements-completed: [ROUTE-01]
duration: 12min
completed: 2026-03-29
---

# Phase 04-01: Guarded Translation Routing Summary

**Policy-first WebLLM routing with explicit skip reasons before any translation execution begins**

## Performance

- **Duration:** 12 min
- **Started:** 2026-03-29T04:23:00Z
- **Completed:** 2026-03-29T04:35:35Z
- **Tasks:** 2
- **Files modified:** 4

## Accomplishments

- Added explicit translation-routing policy metadata so WebLLM eligibility is separated from generic provider readiness.
- Extended route attempts with reason codes and stages so the router can explain why providers were selected, skipped, or blocked.
- Stopped routing-time provider checks from relying on eager lifecycle side effects, which keeps WebLLM selection more truthful.

## Task Commits

This wave landed as one implementation commit because the new route-trace contract and provider-status changes rely on the same guarded WebLLM policy boundary:

1. **Task 1 + Task 2: Add guarded WebLLM translation routing and policy-aware traces** - `pending` (feat)

## Files Created/Modified

- `apps/extension/src/lib/translation/router.ts` - Adds explicit WebLLM policy gating, reason-coded attempts, and side-effect-free routing context.
- `apps/extension/src/lib/translation/provider-status.ts` - Separates eager lifecycle behavior from truthful route-time status checks.
- `apps/extension/src/lib/translation/providers/base.ts` - Defines shared translation policy and route-trace types.
- `apps/extension/src/lib/translation/types.ts` - Extends translation results with richer attempted-provider metadata.

## Decisions Made

- Kept WebLLM policy conservative for translation by blocking it in `lite` mode and honoring an explicit `allowBrowserRuntimeTranslation` policy flag.
- Chose to represent route-explanation details as typed reason codes and stages instead of only concatenated strings, so Phase 4 fallback traces can build on a stable contract.

## Deviations from Plan

None.

## Issues Encountered

- Existing build warnings remain unchanged: browser externalization of Node `url` from `@mlc-ai/web-llm` and the large offscreen chunk warning still appear during `vp run extension#build`, but the build succeeds.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

Wave `04-02` can now reuse the guarded route contract to make translation execution and downgrade traces truthful.
The remaining work is to move WebLLM translation onto the shared translation task contract and preserve fallback reasons through pipeline execution.

---

_Phase: 04-translation-routing-upgrade_
_Completed: 2026-03-29_

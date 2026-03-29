---
phase: 03-structured-inference-integration
plan: 02
subsystem: infra
tags: [webllm, structured-output, detector, resolver, normalization]
requires:
  - phase: 03-01
    provides: task-oriented structured generation contract and host-mapped request settings
provides:
  - normalized structured detector output boundary
  - tighter detector prompt/schema contracts
  - heuristic-first resolver integration for structured AI output
affects: [phase-04, llm-detection, language-resolver, diagnostics]
tech-stack:
  added: []
  patterns: [validate-normalize-reconcile, heuristic-first structured inference]
key-files:
  created: []
  modified:
    - apps/extension/src/lib/language/inference/schema.ts
    - apps/extension/src/lib/language/inference/prompt.ts
    - apps/extension/src/lib/ai/use-cases/llm-detection.ts
    - apps/extension/src/lib/language/resolver.ts
key-decisions:
  - "Structured detector output is now normalized into repo-safe shapes before resolver logic consumes it."
  - "Resolver only merges LLM switcher hints when the AI output actually indicates a credible switcher signal."
patterns-established:
  - "AI JSON parsing alone is not enough; detector output must be normalized and merged against heuristic fallback."
  - "Resolver integration stays additive by gating selector/language merges on credible switcher evidence."
requirements-completed: [INFER-01, INFER-02]
duration: 8min
completed: 2026-03-29
---

# Phase 03-02: Structured Detector Integration Summary

**Evidence-first detector prompt/schema normalization with resolver-side guardrails that keep AI inference additive rather than authoritative**

## Performance

- **Duration:** 8 min
- **Started:** 2026-03-29T03:45:00Z
- **Completed:** 2026-03-29T03:53:03Z
- **Tasks:** 2
- **Files modified:** 4

## Accomplishments

- Added normalization helpers for structured detector output so partial-but-useful AI JSON can be safely coerced instead of being treated as all-or-nothing.
- Tightened the detector prompt to enforce evidence-first, JSON-only behavior with clearer constraints on switcher claims and selector hints.
- Restricted resolver merging so LLM output only upgrades switcher state when it actually carries a credible language-switcher signal.

## Task Commits

This wave landed as one implementation commit because prompt/schema normalization and resolver guardrails rely on the same structured output contract:

1. **Task 1 + Task 2: Normalize structured detector output and reconnect it to the resolver** - `2ca45d0` (feat)

## Files Created/Modified

- `apps/extension/src/lib/language/inference/schema.ts` - Adds structured detector normalization helpers and stronger shape validation.
- `apps/extension/src/lib/language/inference/prompt.ts` - Tightens the detector prompt around evidence ordering and strict JSON output.
- `apps/extension/src/lib/ai/use-cases/llm-detection.ts` - Merges normalized structured output with heuristic-compatible fallback instead of trusting raw parse success.
- `apps/extension/src/lib/language/resolver.ts` - Treats structured detector output as additive and only merges switcher signals when they are credible.

## Decisions Made

- Kept malformed-output recovery inside `llm-detection.ts` so resolver code only sees already-normalized output or ordinary heuristic fallback behavior.
- Used heuristic fallback data as the merge baseline, which preserves deterministic language coverage even when AI output is sparse.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Benign Deviation] Left `llm-detector.ts` unchanged because its thin adapter role already matched the new boundary**

- **Found during:** Task 2 (Reconnect normalized structured detector output to the resolver pipeline)
- **Issue:** The plan listed `apps/extension/src/lib/language/inference/llm-detector.ts`, but after tightening schema/prompt/use-case boundaries, that module no longer needed logic changes.
- **Fix:** Kept the module as a thin summary-builder/use-case adapter and applied the real behavioral changes in `schema.ts`, `llm-detection.ts`, and `resolver.ts`.
- **Files modified:** `apps/extension/src/lib/language/inference/schema.ts`, `apps/extension/src/lib/ai/use-cases/llm-detection.ts`, `apps/extension/src/lib/language/resolver.ts`
- **Verification:** `vp run extension#check`, `vp run extension#build`
- **Committed in:** `2ca45d0`

---

**Total deviations:** 1 auto-fixed (1 benign deviation)
**Impact on plan:** No scope creep. The resulting boundary is cleaner because normalization remains concentrated in the schema/use-case layers.

## Issues Encountered

- Existing build warnings remain unchanged: browser externalization of Node `url` and the large offscreen chunk still appear during `vp run extension#build`, but the build completes successfully.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

Phase 3 is ready for verification: structured generation now has a real request contract, detector output is normalized, and resolver integration stays heuristic-first.
Phase 4 can build on this by making translation routing and provider policy aware of the stronger WebLLM structured-inference contract.

---

_Phase: 03-structured-inference-integration_
_Completed: 2026-03-29_

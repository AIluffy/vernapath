---
phase: 10-diagnostics-and-verification
plan: 02
subsystem: release-diagnostics
tags: [release-checklist, verification, tests, route-trace, provider-expansion]

requires: [10-01]
provides:
  - Provider-aware release checklist with blocking/warning semantics
  - Focused `vite-plus/test` contract coverage for route traces and release diagnostics
  - Runtime verification highlights aligned to remote setup, blocked transport, and restore safety
affects: [phase-close-verification, milestone-v1.1, runtime-summary, diagnostics]

tech-stack:
  added: []
  patterns:
    [
      pure diagnostics builders,
      severity-shaped release checklist,
      focused runtime contract tests,
      extension-local vp test entrypoint,
    ]

key-files:
  created:
    - apps/extension/src/lib/shared/release-checklist.test.ts
    - apps/extension/src/lib/translation/route-trace.test.ts
  modified:
    - apps/extension/package.json
    - apps/extension/src/lib/shared/release-checklist.ts
    - apps/extension/src/lib/shared/runtime-summary.ts

key-decisions:
  - "Release readiness is modeled as pure builder functions so runtime summary and tests consume the same provider-aware checklist contract."
  - "Stable automated verification targets pure diagnostics/runtime helpers instead of live provider execution or browser-host behavior."
  - "Manual milestone-close scenarios remain explicit in checklist and highlights rather than being hidden behind all-green automation."

patterns-established:
  - "Diagnostics builder pattern: release checklist items and verification highlights are generated from current providers, latest route trace, and fallback state."
  - "Focused extension testing: `vp run extension#test` now validates route-trace and release-checklist contracts without external dependencies."

requirements-completed: [OBS-01, OBS-02]

# Metrics
duration: 2026-04-06
completed: 2026-04-06
---

# Phase 10 Plan 2: Diagnostics and Verification Summary

**Provider-aware release readiness, focused diagnostics tests, and milestone-close verification signals**

## Accomplishments

- Replaced the old static WebLLM-heavy checklist with provider-aware release builders that distinguish `blocking` from `warning`.
- Added focused `vite-plus/test` coverage around route-trace helpers and release-checklist / verification-highlight shaping.
- Wired the extension package with a real `test` script so `vp run extension#test` is now part of milestone-close verification.

## Verification

- `vp run extension#check`
- `vp run extension#test`
- `vp run extension#build`

## Files Created/Modified

- `apps/extension/src/lib/shared/release-checklist.ts` - Rebuilt release readiness as pure provider-aware checklist and verification-highlight builders.
- `apps/extension/src/lib/shared/runtime-summary.ts` - Switched runtime summary from static checklist data to dynamic builder output.
- `apps/extension/package.json` - Added the extension-local `test` entrypoint.
- `apps/extension/src/lib/shared/release-checklist.test.ts` - Added focused tests for blocking/warning checklist shaping and verification highlights.
- `apps/extension/src/lib/translation/route-trace.test.ts` - Added focused tests for native/restore trace helpers and route-trace summarization.

## Decisions Made

- Kept the new automated coverage on pure helpers so the suite remains deterministic and CI-friendly.
- Used checklist `status` plus `severity` to separate what blocks ship from what still needs manual milestone-close review.
- Preserved explicit manual verification prompts for dynamic DOM, restore-original, gateway posture, and local-first ordering rather than pretending automation fully replaces them.

## Deviations from Plan

None. The only implementation adjustment was switching test imports from `~/*` aliases to relative imports because `vp test` in the extension package did not auto-resolve the alias.

## User Setup Required

None.

## Next Phase Readiness

- Phase 10 is complete; the milestone is now ready for final verification/UAT closure and milestone-completion workflow.

---

_Phase: 10-diagnostics-and-verification_
_Completed: 2026-04-06_

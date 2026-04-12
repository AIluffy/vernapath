---
phase: 17-diagnostics-and-verification-closeout
plan: 01
subsystem: ui
tags: [diagnostics, svelte, route-trace, provider-readiness, testing]
requires:
  - phase: 16-anylang-bridge-and-routing-migration
    provides: provider-scoped route identity and latest route trace data
provides:
  - structured provider readiness summaries with provider class, next action, and supporting detail
  - shared route explanation summaries for dashboard and page debug consumers
  - dashboard and page debug rendering wired directly to the shared diagnostics contract
affects: [dashboard, page-debug-panel, release-checklist, diagnostics, CONF-02]
tech-stack:
  added: []
  patterns: [shared diagnostics contract builders, provider-first route explanation rendering]
key-files:
  created:
    - apps/extension/src/lib/shared/diagnostics-contract.ts
    - apps/extension/src/lib/shared/runtime-summary.test.ts
    - apps/extension/src/lib/shared/page-debug-panel.test.ts
  modified:
    - apps/extension/src/lib/shared/provider-summary.ts
    - apps/extension/src/lib/shared/runtime-summary.ts
    - apps/extension/src/lib/shared/app-settings-summary.ts
    - apps/extension/src/lib/shared/page-debug-panel.ts
    - apps/extension/src/lib/translation/route-trace.ts
    - apps/extension/src/entrypoints/dashboard/routes/SettingsPage.svelte
    - apps/extension/src/entrypoints/page-language.content/ui/DebugPanelLauncher.svelte
    - apps/extension/src/lib/messaging/protocol.ts
    - apps/extension/src/lib/shared/release-checklist.test.ts
key-decisions:
  - "Kept diagnostics truth in shared builders instead of re-deriving readiness or route copy inside Svelte."
  - "Used provider-first route explanation objects so dashboard and page debug surfaces can share selected-provider and failure-reason wording."
patterns-established:
  - "Provider readiness cards render `readinessSentence -> nextAction -> supportingDetail` from shared summary data."
  - "Route explanations render selected provider, reason code, and supporting detail from `buildPageRouteExplanation(...)`."
requirements-completed: [CONF-02]
duration: 12 min
completed: 2026-04-12
---

# Phase 17 Plan 01: Diagnostics Contract and Surface Wiring Summary

**Structured provider readiness diagnostics and provider-first route explanations wired into the existing dashboard and page debug panel**

## Performance

- **Duration:** 12 min
- **Started:** 2026-04-12T12:12:00Z
- **Completed:** 2026-04-12T12:23:52Z
- **Tasks:** 2
- **Files modified:** 12

## Accomplishments

- Replaced flat diagnostics strings with structured provider readiness and route summary payloads.
- Added focused contract tests for runtime diagnostics, page route explanations, and the updated provider summary interface.
- Updated the dashboard and page debug panel to render selected provider, failure reason, provider class, next action, and attempt reason-code explanations directly from shared builders.

## Task Commits

Each task was committed atomically:

1. **Task 1: Reshape shared diagnostics data for provider readiness and route explanation** - `ecc9902` (feat)
2. **Task 2: Render the structured diagnostics contract in the existing dashboard and page debug surfaces** - `9187629` (feat)

## Files Created/Modified

- `apps/extension/src/lib/shared/diagnostics-contract.ts` - Pure dashboard diagnostics builder for structured provider and runtime summaries.
- `apps/extension/src/lib/shared/provider-summary.ts` - Adds readiness sentence, provider class, next action, and supporting detail fields.
- `apps/extension/src/lib/translation/route-trace.ts` - Adds shared provider-first route explanation shaping for selected provider and attempt reason-code output.
- `apps/extension/src/lib/shared/runtime-summary.ts` - Exposes structured latest-route, selected-provider, and failure-reason truth.
- `apps/extension/src/lib/shared/app-settings-summary.ts` - Switches dashboard diagnostics from flat strings to the structured contract.
- `apps/extension/src/lib/shared/page-debug-panel.ts` - Carries structured route explanation data into the page debug snapshot.
- `apps/extension/src/entrypoints/dashboard/routes/SettingsPage.svelte` - Renders provider readiness cards plus blocking vs needs-review diagnostics groups.
- `apps/extension/src/entrypoints/page-language.content/ui/DebugPanelLauncher.svelte` - Renders shared route explanation fields and reason-code attempt cards.
- `apps/extension/src/lib/shared/runtime-summary.test.ts` - Contract test for dashboard diagnostics payload fields.
- `apps/extension/src/lib/shared/page-debug-panel.test.ts` - Contract test for page route explanation semantics.
- `apps/extension/src/lib/shared/release-checklist.test.ts` - Updated provider-summary fixtures for the expanded shared interface.

## Decisions Made

- Shared diagnostics builders remain the single source of truth for provider readiness and route explanation wording.
- Route explanation objects carry both the top-level story and per-attempt reason-code details so UI surfaces do not have to decode raw trace events.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Isolated contract tests from heavy runtime-only imports**

- **Found during:** Task 1 (Reshape shared diagnostics data for provider readiness and route explanation)
- **Issue:** Initial TDD imports against `app-settings-summary.ts` and `page-debug-panel.ts` pulled in broader runtime dependencies and prevented focused contract execution.
- **Fix:** Added the pure `diagnostics-contract.ts` builder and moved route explanation shaping to the lightweight `route-trace.ts` seam so tests could target the contract directly.
- **Files modified:** `apps/extension/src/lib/shared/diagnostics-contract.ts`, `apps/extension/src/lib/translation/route-trace.ts`, related consumers/tests
- **Verification:** `vp run extension#test -- run src/lib/shared/runtime-summary.test.ts src/lib/shared/page-debug-panel.test.ts`
- **Committed in:** `ecc9902`

---

**Total deviations:** 1 auto-fixed (1 blocking)
**Impact on plan:** The deviation kept the work on the planned seams and reduced test fragility without adding a new diagnostics subsystem.

## Issues Encountered

- `vp run extension#check` still fails on pre-existing type errors in `apps/extension/src/lib/translation/providers/anylang/chatgpt.ts`, `apps/extension/src/lib/translation/pipeline.test.ts`, and `apps/extension/src/lib/translation/providers/anylang/chatgpt.test.ts`. Those files were outside this plan’s scope and were not modified.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Dashboard and page diagnostics now expose the shared readiness and route truth needed for closeout verification.
- Remaining verification risk is limited to the unrelated existing `chatgpt`/pipeline type errors that block a clean full `vp run extension#check`.

## Self-Check: PASSED

_Phase: 17-diagnostics-and-verification-closeout_
_Completed: 2026-04-12_

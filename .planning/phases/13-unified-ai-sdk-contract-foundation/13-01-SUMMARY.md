---
phase: 13-unified-ai-sdk-contract-foundation
plan: 01
subsystem: infra
tags: [ai-sdk, dispatcher, translation-runtime, offscreen, messaging]
requires: []
provides:
  - unified translation execution contract types
  - ai dispatcher for single-text and batch translation
  - shared provider metadata preservation across background and offscreen hosts
affects: [13-02, phase-14, route-trace, provider-status]
tech-stack:
  added: []
  patterns:
    - app-owned ai dispatcher
    - execution metadata preserved at the dispatcher boundary
    - host-aware provider task routing
key-files:
  created:
    - apps/extension/src/lib/ai/dispatcher.ts
    - apps/extension/src/lib/ai/dispatcher.test.ts
  modified:
    - packages/translation-runtime/src/types.ts
    - packages/translation-runtime/src/index.ts
    - apps/extension/src/lib/ai/types.ts
    - apps/extension/src/lib/ai/facade.ts
    - apps/extension/src/lib/messaging/background-handlers.ts
    - apps/extension/src/lib/messaging/offscreen-handlers.ts
key-decisions:
  - "Kept the project-owned contract in app and shared runtime code instead of letting provider implementations define the runtime seam."
  - "Used one dispatcher to preserve providerId, transport, model, baseUrl, and host metadata for both single-text and batch translation."
  - "Kept WebLLM on the offscreen-owned host path while allowing non-WebLLM provider lifecycle tasks to execute from background."
patterns-established:
  - "AI provider selection happens locally, but translation execution flows through dispatcher helpers."
  - "Messaging handlers can preserve task-name compatibility while delegating provider work to a unified dispatcher."
requirements-completed: [TRANS-01, TRANS-02]
duration: 18min
completed: 2026-04-11
---

# Phase 13-01: Unified AI Dispatcher Summary

**A project-owned translation execution contract now preserves provider metadata while routing AI-backed translation work through one background or offscreen-aware dispatcher**

## Performance

- **Duration:** 18 min
- **Started:** 2026-04-11T02:38:21.896Z
- **Completed:** 2026-04-11T02:56:30Z
- **Tasks:** 2
- **Files modified:** 8

## Accomplishments

- Added shared translation execution contract types for single-text and batch translation, including provider metadata and execution host ownership.
- Introduced `apps/extension/src/lib/ai/dispatcher.ts` plus regression tests so AI translation work now flows through one app-owned dispatcher seam.
- Rewired background and offscreen provider lifecycle handling to use dispatcher helpers instead of bespoke provider-specific branches.

## Task Commits

Each task was committed atomically:

1. **Task 1: Define the unified translation execution types and dispatcher contract** - `ccc77cd` (feat)
2. **Task 2: Route host-specific provider and batch execution through the dispatcher boundary** - `0054cf0` (feat)

## Files Created/Modified

- `packages/translation-runtime/src/types.ts` - Adds execution-host and provider-ref contract types for unified translation execution.
- `packages/translation-runtime/src/index.ts` - Re-exports the new execution contract types.
- `apps/extension/src/lib/ai/types.ts` - Adds dispatcher request and result contracts for translation and provider lifecycle work.
- `apps/extension/src/lib/ai/dispatcher.ts` - Central dispatcher for AI-backed single-text, batch, and provider-task execution.
- `apps/extension/src/lib/ai/dispatcher.test.ts` - Verifies single-text and batch translation preserve provider metadata through the dispatcher.
- `apps/extension/src/lib/ai/facade.ts` - Routes AI translation through the dispatcher seam.
- `apps/extension/src/lib/messaging/background-handlers.ts` - Dispatches non-WebLLM AI provider lifecycle work from background when offscreen is not required.
- `apps/extension/src/lib/messaging/offscreen-handlers.ts` - Routes AI provider tasks and AI batch translation through the dispatcher on the offscreen host.

## Decisions Made

- Kept the shared execution contract in `packages/translation-runtime` and the concrete dispatcher in `apps/extension/src/lib/ai` so later AI SDK migrations do not create `ai <-> translation` ownership loops.
- Preserved existing task names such as `provider.get-status` and `translation.batch` while changing the implementation behind them.
- Treated WebLLM as an offscreen-owned executor even when the contract is unified, preserving the host boundary decided in earlier milestones.

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

- The new dispatcher test initially used hoisted Vitest mocks incorrectly; this was corrected with `vi.hoisted(...)` before final verification.
- A stale `.git/index.lock` was left behind by an accidental parallel `git add` and `git commit`; the stale lock was removed before task commits resumed.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

Plan `13-02` can now rewire translation-provider wrappers, settings normalization, and routing logic onto the dispatcher-backed contract.
The remaining work in Phase 13 is to preserve Native First, restore behavior, transport-policy gating, and provider-id compatibility after the runtime rewiring.

---

_Phase: 13-unified-ai-sdk-contract-foundation_
_Completed: 2026-04-11_

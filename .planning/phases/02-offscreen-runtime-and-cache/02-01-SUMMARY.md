---
phase: 02-offscreen-runtime-and-cache
plan: 01
subsystem: infra
tags: [webllm, offscreen, wxt, messaging, runtime]
requires:
  - phase: 01-official-engine-foundation
    provides: official WebLLM adapter and truthful lifecycle baseline
provides:
  - offscreen-owned WebLLM host module
  - typed WebLLM offscreen lifecycle and generation task contracts
  - runtime and provider dispatch through the offscreen host path
affects: [02-02, provider-summary, runtime-summary, webllm-runtime]
tech-stack:
  added: []
  patterns: [offscreen-owned engine lifecycle, host-dispatched provider execution]
key-files:
  created:
    - apps/extension/src/lib/ai/runtime/webllm-offscreen-host.ts
  modified:
    - apps/extension/src/lib/browser/offscreen.ts
    - apps/extension/src/lib/messaging/offscreen-handlers.ts
    - apps/extension/src/lib/messaging/protocol.ts
    - apps/extension/src/lib/ai/runtime/webllm-runtime.ts
    - apps/extension/src/lib/ai/providers/webllm.ts
    - apps/extension/src/lib/ai/types.ts
key-decisions:
  - "Made the offscreen document the only extension-managed owner of the live WebLLM engine instance."
  - "Added explicit webllm.* offscreen tasks instead of overloading generic provider lifecycle messages."
patterns-established:
  - "Visible extension contexts trigger WebLLM work through RPC and only persist host-reported state."
  - "Translation batch handling special-cases WebLLM inside the offscreen host to avoid recursive provider dispatch."
requirements-completed: [CACHE-02]
duration: 9min
completed: 2026-03-28
---

# Phase 02-01: Offscreen Host Ownership Summary

**Offscreen-owned WebLLM lifecycle and generation dispatch, with the visible runtime reduced to a host-triggering facade**

## Performance

- **Duration:** 9 min
- **Started:** 2026-03-28T14:43:00Z
- **Completed:** 2026-03-28T14:52:21Z
- **Tasks:** 2
- **Files modified:** 7

## Accomplishments

- Created a dedicated offscreen WebLLM host module that owns model load, warmup, retry, unload, generation, and persisted host state.
- Expanded the offscreen messaging contract with explicit `webllm.*` tasks for lifecycle and generation work.
- Refactored the runtime facade and provider so visible extension surfaces no longer retain the live WebLLM engine singleton.

## Task Commits

Each task was committed atomically:

1. **Task 1: Add a dedicated offscreen WebLLM host and expand task contracts for full lifecycle dispatch** - `31fbb8f` (feat)
2. **Task 2: Refactor the WebLLM runtime facade and provider to dispatch through the offscreen host** - `1447159` (feat)

## Files Created/Modified

- `apps/extension/src/lib/ai/runtime/webllm-offscreen-host.ts` - Offscreen-owned WebLLM host that keeps the live adapter instance and persists lifecycle state.
- `apps/extension/src/lib/messaging/protocol.ts` - Adds explicit `webllm.get-state`, `initialize`, `warmup`, `retry`, `unload`, and `generate` offscreen tasks.
- `apps/extension/src/lib/messaging/offscreen-handlers.ts` - Routes WebLLM lifecycle and translation work through the new host module.
- `apps/extension/src/lib/browser/offscreen.ts` - Keeps lazy offscreen creation and clarifies that WebLLM runtime hosting is one of its responsibilities.
- `apps/extension/src/lib/ai/runtime/webllm-runtime.ts` - Becomes an RPC-based facade that syncs host state instead of retaining the engine.
- `apps/extension/src/lib/ai/providers/webllm.ts` - Continues honoring the configured default model while delegating through the host-aware runtime.
- `apps/extension/src/lib/ai/types.ts` - Adds provider-level `unload()` support needed by the host-routed WebLLM provider.

## Decisions Made

- Used explicit WebLLM task names so later host reconciliation and cache metadata can evolve without weakening type safety in the shared offscreen protocol.
- Kept WebLLM translation execution inside the offscreen host path for `translation.batch` so WebLLM does not recursively call back into the same provider pipeline.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Benign Deviation] Kept background dispatch unchanged because lazy offscreen creation was already centralized**

- **Found during:** Task 1 (Add a dedicated offscreen WebLLM host and expand task contracts for full lifecycle dispatch)
- **Issue:** The plan listed `background-handlers.ts`, but tracing the dispatch path showed lazy offscreen creation was already guaranteed by `runOffscreenTask()` in `browser/offscreen.ts`.
- **Fix:** Updated the offscreen justification string in `browser/offscreen.ts` and left `background-handlers.ts` untouched to avoid redundant wiring.
- **Files modified:** `apps/extension/src/lib/browser/offscreen.ts`
- **Verification:** `vp run extension#check`, `vp run extension#build`
- **Committed in:** `31fbb8f`

---

**Total deviations:** 1 auto-fixed (1 benign deviation)
**Impact on plan:** No scope creep. The host boundary and lazy creation behavior match the intended architecture with less code churn.

## Issues Encountered

None

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

Wave `02-02` can now add host-aware snapshot metadata and truthful reconciliation on top of the offscreen-owned runtime path.
The remaining work is to persist cache/rebuild hints and make summary surfaces explain whether a model load was cold, cache-reused, or triggered by host rebuild.

---

_Phase: 02-offscreen-runtime-and-cache_
_Completed: 2026-03-28_

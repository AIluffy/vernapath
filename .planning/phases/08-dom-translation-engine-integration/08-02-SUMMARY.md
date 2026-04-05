---
phase: 08-dom-translation-engine-integration
plan: 02
subsystem: extension-runtime
tags: [domtranslator, persistent-dom, restore-flow, runtime-state, content-script]

requires: [08-01]
provides:
  - Persistent fallback DOM translation sessions with explicit restore ownership
  - Background/content/runtime restore message paths and session-safe replacement
  - Incremental dynamic DOM translation with explicit observe/restore lifecycle
affects: [phase-09, phase-10, runtime-diagnostics, page-language-content]

tech-stack:
  added: []
  patterns:
    [
      page-owned persistent translation session,
      explicit restore message contract,
      observe-then-restore dom session lifecycle,
    ]

key-files:
  created: []
  modified:
    - apps/extension/src/lib/messaging/protocol.ts
    - apps/extension/src/lib/messaging/rpc.ts
    - apps/extension/src/lib/messaging/content-handlers.ts
    - apps/extension/src/lib/messaging/tab-language-runtime.ts
    - apps/extension/src/lib/messaging/background-handlers.ts
    - apps/extension/src/lib/runtime/session-state.ts
    - apps/extension/src/lib/translation/dom/engine.ts
    - apps/extension/src/lib/translation/dom/domtranslator-engine.ts
    - apps/extension/src/lib/translation/pipeline.ts

key-decisions:
  - "The content script owns exactly one active `PageTranslationDomSession` per page so fallback translation can be replaced or restored without stale DOM ownership."
  - "Restore is a first-class runtime message path (`translation.restore` and `translation.restore.local`) instead of an implicit side effect hidden inside a new fallback run."
  - "Persistent translation sessions expose explicit `observe()` and `restore()` lifecycle hooks while `domtranslator` handles incremental updates and lazy scheduling underneath."

patterns-established:
  - "Restore-before-replace coordination: native switch and new fallback runs explicitly restore any prior fallback session before taking ownership."
  - "Truthful fallback session state: runtime session storage now distinguishes `idle`, `translated`, and `restoring` for DOM-owned fallback mode."

requirements-completed: [DOM-01, DOM-02, DOM-03]

# Metrics
duration: 18m
completed: 2026-04-05
---

# Phase 8 Plan 2: DOM Translation Engine Integration Summary

**Persistent fallback DOM translation sessions with explicit restore flows, runtime state, and dynamic DOM observation**

## Performance

- **Duration:** 18m
- **Started:** 2026-04-05T16:03:25Z
- **Completed:** 2026-04-05T16:23:25Z
- **Tasks:** 2
- **Files modified:** 9

## Accomplishments

- Promoted fallback translation from a one-shot mutation pass into a persistent page mode with explicit session ownership and clean restore.
- Added explicit restore contracts across background, runtime, and content layers so native switching and fallback replacement do not leave stale translated DOM behind.
- Extended the `domtranslator` wrapper with an explicit observe/restore lifecycle while preserving incremental dynamic DOM handling and lazy scheduling.

## Task Commits

Each task was committed atomically:

1. **Task 1: Add explicit restore and active-session coordination across content, background, and runtime** - `f40df75` (`feat(08-02): add persistent dom translation sessions`)
2. **Task 2: Turn the DOM engine session into a persistent, incrementally updating page-translation mode** - `f40df75` (`feat(08-02): add persistent dom translation sessions`)

## Files Created/Modified

- `apps/extension/src/lib/messaging/protocol.ts` - Added explicit `translation.restore` and `translation.restore.local` message contracts and responses.
- `apps/extension/src/lib/messaging/rpc.ts` - Added the top-level restore RPC helper for extension callers.
- `apps/extension/src/lib/messaging/content-handlers.ts` - Added page-local active session ownership, restore handling, and fallback-session replacement logic.
- `apps/extension/src/lib/messaging/tab-language-runtime.ts` - Restores active fallback DOM sessions before native success or fallback replacement and records truthful runtime state.
- `apps/extension/src/lib/messaging/background-handlers.ts` - Added explicit restore dispatch and runtime state cleanup for fallback session teardown.
- `apps/extension/src/lib/runtime/session-state.ts` - Added `fallbackTranslationState` to track DOM fallback ownership truthfully.
- `apps/extension/src/lib/translation/dom/engine.ts` - Extended the DOM session contract with explicit `observe()` / `restore()` lifecycle hooks.
- `apps/extension/src/lib/translation/dom/domtranslator-engine.ts` - Added persistent-session lifecycle wiring, processed-node forwarding, and `domtranslator`-backed incremental observation.
- `apps/extension/src/lib/translation/pipeline.ts` - Added persistent/lazy DOM translation options and surfaced the active DOM session to callers.

## Decisions Made

- Kept session ownership in extension code instead of letting `domtranslator` leak directly into content-handler orchestration.
- Made restore explicit at the message/protocol layer so runtime transitions are inspectable and phase-10 diagnostics can explain them later.
- Treated `observe()` as part of the local session contract so persistent translation is visible in project code rather than only implied by third-party behavior.

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

- TypeScript narrowed the local `pendingSession` variable too aggressively in `content-handlers.ts`, which made the restore path appear unreachable. Resolved by capturing the session into an explicitly typed local before the success/failure branch and re-running `vp run extension#check`.

## User Setup Required

None - no external service or dashboard configuration was introduced in this wave.

## Next Phase Readiness

- Phase 8 is complete: fallback DOM translation now behaves like a persistent, reversible page mode rather than a one-shot rewrite.
- Phase 9 can focus on provider UX, policy, and security without reopening the DOM engine boundary or restore/session ownership model.

---

_Phase: 08-dom-translation-engine-integration_
_Completed: 2026-04-05_

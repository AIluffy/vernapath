---
phase: 14-local-and-browser-provider-migration
plan: 02
subsystem: runtime
tags: [ai-sdk, ollama, webllm, offscreen, wxt, regression]
requires:
  - phase: 14-01
    provides: AI SDK-backed Ollama and WebLLM providers behind the unified dispatcher seam
provides:
  - Dispatcher-driven managed provider execution metadata without direct WebLLM helper imports in runtime call sites
  - Offscreen messaging that routes provider tasks and translation batches through dispatcher/provider contracts
  - Regression coverage for Ollama compatibility metadata, WebLLM offscreen ownership, Native First, and wasm fallback continuity
affects:
  [
    phase-15-gateway-and-lm-studio-provider-expansion,
    phase-17-diagnostics-and-verification-closeout,
  ]
tech-stack:
  added: []
  patterns:
    [
      provider-owned host execution,
      dispatcher-backed messaging,
      compatibility-first regression coverage,
    ]
key-files:
  created: []
  modified:
    - apps/extension/src/lib/ai/types.ts
    - apps/extension/src/lib/ai/dispatcher.ts
    - apps/extension/src/lib/ai/providers/ollama.ts
    - apps/extension/src/lib/ai/providers/webllm.ts
    - apps/extension/src/lib/messaging/offscreen-handlers.ts
    - apps/extension/src/lib/ai/dispatcher.test.ts
    - apps/extension/src/lib/translation/router.test.ts
    - apps/extension/src/lib/translation/route-trace.test.ts
key-decisions:
  - "Keep WebLLM host-specific execution inside the provider module so dispatcher and messaging code only depend on the provider contract."
  - "Preserve offscreen ownership by passing execution host context through dispatcher metadata instead of reintroducing helper imports at call sites."
  - "Lock compatibility with focused router and route-trace regressions rather than reshaping translation routing behavior."
patterns-established:
  - "Managed AI providers receive execution host, model, transport, and base URL through shared dispatcher context."
  - "Offscreen handlers delegate WebLLM runtime-only tasks through a provider-owned helper instead of calling host internals directly."
requirements-completed: [AISDK-01, AISDK-02, COMP-01]
duration: 13 min
completed: 2026-04-11
---

# Phase 14 Plan 02: Local and Browser Provider Migration Summary

**Dispatcher-backed Ollama and WebLLM runtime call sites with offscreen-owned WebLLM execution and regression coverage for Native First plus wasm fallback continuity**

## Performance

- **Duration:** 13 min
- **Started:** 2026-04-11T07:55:00Z
- **Completed:** 2026-04-11T08:07:39Z
- **Tasks:** 2
- **Files modified:** 8

## Accomplishments

- Removed the dispatcher's direct WebLLM generation path and passed execution host, transport, model, and base URL through the provider contract.
- Kept WebLLM offscreen-owned while moving messaging-layer provider tasks and translation batching onto dispatcher-backed routing.
- Added regression checks proving Ollama compatibility metadata, WebLLM offscreen identity, `native-site-switch`, and `wasm-nmt` fallback selection stayed stable.

## Task Commits

No git commits were created in this execution because commit ownership was explicitly reserved for the orchestrator.

## Files Created/Modified

- `apps/extension/src/lib/ai/types.ts` - Added shared execution context for provider calls and provider task dispatch.
- `apps/extension/src/lib/ai/dispatcher.ts` - Removed inline WebLLM helper usage and routed translation and provider tasks through provider contracts.
- `apps/extension/src/lib/ai/providers/ollama.ts` - Preserved root URL and model override compatibility through provider-owned config resolution.
- `apps/extension/src/lib/ai/providers/webllm.ts` - Centralized host-aware WebLLM execution, lifecycle tasks, and offscreen task delegation in the provider module.
- `apps/extension/src/lib/messaging/offscreen-handlers.ts` - Replaced direct WebLLM host helper imports with provider-owned offscreen task routing.
- `apps/extension/src/lib/ai/dispatcher.test.ts` - Locked dispatcher metadata expectations for Ollama base URL and WebLLM offscreen host execution.
- `apps/extension/src/lib/translation/router.test.ts` - Added fallback routing cases for unavailable or disabled AI providers with `wasm-nmt` continuity.
- `apps/extension/src/lib/translation/route-trace.test.ts` - Preserved WebLLM provider identity and transport across restore success traces.

## Decisions Made

- Kept the existing `provider.get-status`, `provider.initialize`, `provider.warmup`, and `translation.batch` message names unchanged so migration stayed compatibility-safe for the messaging boundary.
- Used provider-owned host switching for WebLLM instead of teaching dispatcher or messaging code about host internals.
- Left non-LLM providers untouched and proved continuity through tests rather than router refactors.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Fixed provider-context typing and runtime-state mapping errors**

- **Found during:** Task 1 verification
- **Issue:** The initial provider-context changes introduced a precedence bug in Ollama config resolution and a WebLLM runtime-state type mismatch during provider task mapping.
- **Fix:** Parenthesized the Ollama model fallback expression and switched background WebLLM provider-task status reads to the real runtime state API.
- **Files modified:** `apps/extension/src/lib/ai/providers/ollama.ts`, `apps/extension/src/lib/ai/providers/webllm.ts`
- **Verification:** `vp run extension#check`
- **Committed in:** Not committed; orchestrator-owned commit pending

**2. [Rule 3 - Blocking] Fixed new router regression test fixture assumptions**

- **Found during:** Task 2 verification
- **Issue:** The new `wasm-nmt` fallback scenario initially omitted an Ollama mock status and assumed WebLLM would still be evaluated in lite mode after reordering.
- **Fix:** Added the missing fixture and aligned the test with the router's real lite-mode ordering behavior.
- **Files modified:** `apps/extension/src/lib/translation/router.test.ts`
- **Verification:** `vp run extension#test`
- **Committed in:** Not committed; orchestrator-owned commit pending

---

**Total deviations:** 2 auto-fixed (2 blocking)
**Impact on plan:** Both fixes were required to satisfy the planned verification loop. Scope stayed inside the runtime migration and regression coverage described by the plan.

## Issues Encountered

- `vp run extension#build` still emits the pre-existing `@mlc-ai/web-llm` browser externalization warning for `url` plus large chunk warnings, but the build completes successfully and these warnings are outside this plan's change scope.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Phase 15 can build on a cleaner dispatcher/provider seam because managed providers now own host-specific execution behavior.
- Diagnostics and future provider expansion can rely on stable execution metadata, route traces, and fallback regression coverage.
- Orchestrator-owned commit and state bookkeeping remain pending by user instruction.

---

_Phase: 14-local-and-browser-provider-migration_
_Completed: 2026-04-11_

---
phase: 07-anylang-adapter-integration
plan: 02
subsystem: extension-runtime
tags: [anylang, scheduler, offscreen, translation-cache, remote-providers]

requires: [07-01]
provides:
  - Curated `LibreTranslate` and `ChatGPT` adapters registered under the shared translation runtime
  - Scheduler-backed `translateBatch` execution for curated `anylang` providers
  - Variant-aware translation cache identity and offscreen batch context passthrough
affects: [phase-08, phase-09, remote-provider-ux, future-http-api]

tech-stack:
  added: []
  patterns:
    [
      scheduler-backed adapter batching,
      provider-variant cache identity,
      offscreen provider-context passthrough,
    ]

key-files:
  created:
    - apps/extension/src/lib/translation/providers/anylang/chatgpt.ts
    - apps/extension/src/lib/translation/providers/anylang/libretranslate.ts
    - apps/extension/src/lib/translation/providers/anylang/scheduler.ts
  modified:
    - apps/extension/src/lib/translation/providers/anylang/base.ts
    - apps/extension/src/lib/translation/providers/anylang/transport-policy.ts
    - apps/extension/src/lib/translation/providers/base.ts
    - apps/extension/src/lib/translation/router.ts
    - apps/extension/src/lib/translation/provider-status.ts
    - apps/extension/src/lib/translation/pipeline.ts
    - apps/extension/src/lib/translation/cache.ts
    - apps/extension/src/lib/messaging/protocol.ts
    - apps/extension/src/lib/messaging/offscreen-handlers.ts

key-decisions:
  - "The first ChatGPT adapter uses a gateway-style `http-api` fetcher built on `anylang` LLM primitives so the extension does not absorb raw secret handling."
  - "Batch execution is now discovered through the provider contract first, while offscreen remains the execution bridge for `anylang` and heavier batch paths."
  - "Translation cache identity includes `providerVariant` so remote results differing by transport, endpoint, or model cannot collide."

patterns-established:
  - "Scheduler-backed provider batching: curated `anylang` adapters own `translateBatch` through `SchedulerWithCache` rather than per-node pipeline loops."
  - "Variant-aware remote caching: page translation cache keys now include provider id plus a transport/model/base-url variant namespace."

requirements-completed: [TRN-01, TRN-02, TRN-03]

# Metrics
duration: 14m
completed: 2026-04-05
---

# Phase 7 Plan 2: AnyLang Adapter Integration Summary

**Curated `LibreTranslate` and `ChatGPT` adapters with scheduler-backed offscreen batching and provider-variant cache identity**

## Performance

- **Duration:** 14m
- **Started:** 2026-04-05T14:22:49Z
- **Completed:** 2026-04-05T14:36:43Z
- **Tasks:** 2
- **Files modified:** 12

## Accomplishments

- Registered one classic and one LLM-backed `anylang` adapter under the shared translation runtime without changing the product’s local-first default posture.
- Added scheduler-backed `translateBatch` executors so curated adapters batch through `translation.batch` / offscreen instead of falling back to one call per text node.
- Extended translation cache identity with `providerVariant` and threaded provider context through offscreen execution so transport, endpoint, and model differences stay isolated.

## Task Commits

Each task was committed atomically:

1. **Task 1: Add curated `LibreTranslate` and `ChatGPT` adapters and register them under the shared runtime** - `19afd87` (`feat(07-02): register curated anylang providers`)
2. **Task 2: Wire scheduler-backed batch execution and cache-aware identity for `anylang` providers** - `f9a39f1` (`feat(07-02): add scheduler-backed anylang batching`)

## Files Created/Modified

- `apps/extension/src/lib/translation/providers/anylang/libretranslate.ts` - Added the curated classic translator adapter with switchable browser-direct / configured-endpoint behavior.
- `apps/extension/src/lib/translation/providers/anylang/chatgpt.ts` - Added the curated LLM-backed adapter using a gateway-style `http-api` fetcher and model-aware status/setup metadata.
- `apps/extension/src/lib/translation/providers/anylang/scheduler.ts` - Added the scheduler-backed batch executor shared by curated `anylang` adapters.
- `apps/extension/src/lib/translation/providers/base.ts` - Registered both remote-service adapters and added transport/variant helpers for downstream cache and pipeline code.
- `apps/extension/src/lib/translation/pipeline.ts` - Switched page fallback execution to prefer provider batch execution and to route `anylang` / heavy batches through offscreen.
- `apps/extension/src/lib/translation/cache.ts` - Added `providerVariant` to cache entries and keys so remote provider variants do not overwrite each other.
- `apps/extension/src/lib/messaging/protocol.ts` and `apps/extension/src/lib/messaging/offscreen-handlers.ts` - Carried provider context through `translation.batch` so offscreen execution uses the same transport/model/base-url inputs as routing.
- `apps/extension/src/lib/translation/provider-status.ts` - Stopped leaking Ollama/WebLLM defaults into generic provider context so remote adapters are not falsely treated as preconfigured.
- `apps/extension/src/lib/translation/providers/anylang/base.ts` and `apps/extension/src/lib/translation/providers/anylang/transport-policy.ts` - Added runtime transport resolution helpers used by both routing and cache identity.
- `apps/extension/src/lib/translation/router.ts` - Fixed transport-policy evaluation so `anylang` skip reasons actually execute during route selection.

## Decisions Made

- Kept ChatGPT on a gateway-style `http-api` path instead of introducing raw API-key handling into extension settings.
- Let adapters own batching through `translateBatch`, while pipeline logic now only decides when to call batch and when to bridge to offscreen.
- Treated variant-aware cache identity as part of correctness, not an optimization, because remote adapters can differ semantically by transport, endpoint, and model.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Route policy returned before `anylang` transport checks**

- **Found during:** Task 1 (curated provider registration)
- **Issue:** `router.ts` still returned early for every non-`webllm` provider, so the Phase 7 transport-policy branch never actually ran for `anylang` adapters.
- **Fix:** Reworked the policy function so WebLLM keeps its special-case checks and `anylang` transport gating still executes afterward.
- **Files modified:** `apps/extension/src/lib/translation/router.ts`
- **Verification:** `vp run extension#check`
- **Committed in:** `19afd87`

**2. [Rule 1 - Bug] Generic provider context leaked local provider defaults into remote adapters**

- **Found during:** Task 2 (scheduler-backed batching and cache-aware identity)
- **Issue:** Generic provider context inherited Ollama base URL and WebLLM model defaults, which made remote adapters look configured even when no remote endpoint/model had actually been supplied.
- **Fix:** Removed those generic defaults from provider-context construction and passed explicit provider context through `translation.batch`.
- **Files modified:** `apps/extension/src/lib/translation/provider-status.ts`, `apps/extension/src/lib/messaging/protocol.ts`, `apps/extension/src/lib/messaging/offscreen-handlers.ts`
- **Verification:** `vp run extension#check`, `vp run extension#build`
- **Committed in:** `f9a39f1`

---

**Total deviations:** 2 auto-fixed (2 bug)
**Impact on plan:** Both fixes were required for correctness and truthful provider diagnostics. No scope creep beyond making the planned adapter/runtime behavior actually work.

## Issues Encountered

- TypeScript narrowed the `providerVariant` segment array in `providers/base.ts` to `TranslationTransport[]`, which rejected additional `base=` and `model=` segments during `svelte-check`. Widened the array to `string[]` and re-ran `vp run extension#check`.

## User Setup Required

None - no new user-setup artifact was generated in this phase. The remote adapters remain disabled by default until later provider UX exposes endpoint and model configuration.

## Next Phase Readiness

- Phase 7 is complete: the runtime now proves one classic translator, one LLM-backed translator, transport-aware gating, scheduler-backed batch execution, and variant-aware cache isolation.
- Phase 8 can integrate `domtranslator` on top of this provider/runtime boundary without reopening provider registration, offscreen batch protocol, or cache identity semantics.

---

_Phase: 07-anylang-adapter-integration_
_Completed: 2026-04-05_

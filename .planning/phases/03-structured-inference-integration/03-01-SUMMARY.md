---
phase: 03-structured-inference-integration
plan: 01
subsystem: infra
tags: [webllm, structured-output, inference, ai-runtime, detection]
requires:
  - phase: 02-offscreen-runtime-and-cache
    provides: offscreen-owned WebLLM runtime and truthful host/cache lifecycle
provides:
  - task-oriented AI generation contract
  - WebLLM host mapping for structured generation settings
  - non-chat structured detector call sites
affects: [03-02, llm-detection, ai-types, webllm-offscreen-host]
tech-stack:
  added: []
  patterns: [task-oriented generation config, host-mapped structured output requests]
key-files:
  created: []
  modified:
    - apps/extension/src/lib/ai/types.ts
    - apps/extension/src/lib/ai/runtime/webllm-offscreen-host.ts
    - apps/extension/src/lib/ai/providers/mock.ts
    - apps/extension/src/lib/ai/providers/ollama.ts
    - apps/extension/src/lib/ai/use-cases/llm-detection.ts
key-decisions:
  - "Promoted structured generation from a boolean flag to a task-oriented contract with bounded generation settings."
  - "Kept request-to-WebLLM translation inside the offscreen host so use-case modules still avoid raw engine config details."
patterns-established:
  - "Structured inference callers should supply task intent through generation config, not provider-specific request fields."
  - "Provider fallback paths can honor the same task contract without introducing chat-specific abstractions."
requirements-completed: [INFER-02, INFER-03]
duration: 11min
completed: 2026-03-29
---

# Phase 03-01: Structured Generation Contract Summary

**Task-oriented structured generation config routed through the offscreen WebLLM host without introducing chat-mode abstractions**

## Performance

- **Duration:** 11 min
- **Started:** 2026-03-29T03:38:00Z
- **Completed:** 2026-03-29T03:49:20Z
- **Tasks:** 2
- **Files modified:** 5

## Accomplishments

- Added a shared generation contract for task-specific settings such as JSON response mode, temperature, token limits, and stop sequences.
- Updated the offscreen WebLLM host to map that contract into real completion request fields while preserving the Phase 2 host boundary.
- Switched `llm-detection` away from ad hoc `structured: true` calls and kept the AI layer explicitly non-chat-oriented.

## Task Commits

This wave landed as one implementation commit because the shared request contract and the detector call-site migration needed to stay in sync:

1. **Task 1 + Task 2: Add structured generation contract and migrate detector call sites** - `6d5e516` (feat)

## Files Created/Modified

- `apps/extension/src/lib/ai/types.ts` - Adds shared response-format and generation-task config types.
- `apps/extension/src/lib/ai/runtime/webllm-offscreen-host.ts` - Maps task-oriented config into concrete WebLLM request fields.
- `apps/extension/src/lib/ai/providers/mock.ts` - Keeps structured test responses aligned with the new task contract.
- `apps/extension/src/lib/ai/providers/ollama.ts` - Applies the same task-oriented generation settings on fallback provider paths.
- `apps/extension/src/lib/ai/use-cases/llm-detection.ts` - Uses the structured detection generation preset instead of bare boolean flags.

## Decisions Made

- Preserved backward compatibility by keeping `structured`/`schema` on `AiGenerateInput` for now, while treating the new `generation` contract as the preferred path.
- Kept the task contract small and repo-oriented instead of mirroring every provider-specific generation option directly.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Benign Deviation] Extended Ollama fallback requests to honor the same structured generation settings**

- **Found during:** Task 2 (Preserve non-chat product boundaries while tightening structured generation call sites)
- **Issue:** `llm-detection` can select either WebLLM or Ollama, so changing only the WebLLM path would have left fallback providers ignoring the new generation contract.
- **Fix:** Threaded the same bounded generation options into the Ollama request builders so structured detection intent survives provider fallback.
- **Files modified:** `apps/extension/src/lib/ai/providers/ollama.ts`
- **Verification:** `vp run extension#check`, `vp run extension#build`
- **Committed in:** `6d5e516`

---

**Total deviations:** 1 auto-fixed (1 benign deviation)
**Impact on plan:** No scope creep. The extra change keeps the new request contract coherent across the two providers the detector actually uses.

## Issues Encountered

- Existing WebLLM build warnings remain unchanged: browser externalization of Node `url` and a large offscreen chunk still appear during `vp run extension#build`, but the build succeeds.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

Wave `03-02` can now focus on prompt/schema tightening and structured output normalization without reopening the request contract.
The remaining work is to make detector parsing more resilient and reconnect normalized output to the heuristic-first resolver path.

---

_Phase: 03-structured-inference-integration_
_Completed: 2026-03-29_

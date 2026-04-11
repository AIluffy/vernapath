---
phase: 14-local-and-browser-provider-migration
plan: 01
subsystem: infra
tags: [ai-sdk, ollama, webllm, browser-ai, wxt]
requires:
  - phase: 13-unified-ai-sdk-contract-foundation
    provides: project-owned dispatcher, provider contract, and offscreen execution boundaries
provides:
  - AI SDK-backed Ollama execution behind the existing provider contract
  - Offscreen-owned Browser AI WebLLM adapter and host lifecycle integration
  - Dispatcher regression coverage for WebLLM offscreen execution
affects:
  [14-02, 15-gateway-and-lm-studio-provider-expansion, 16-anylang-bridge-and-routing-migration]
tech-stack:
  added: [ai, ollama-ai-provider-v2, "@browser-ai/web-llm"]
  patterns:
    [
      provider-internal ai sdk adapters,
      offscreen-owned browser model session,
      catalog-backed dependency additions,
    ]
key-files:
  created: [apps/extension/src/lib/ai/runtime/browser-ai-webllm.ts]
  modified:
    [
      apps/extension/package.json,
      pnpm-workspace.yaml,
      pnpm-lock.yaml,
      apps/extension/src/lib/ai/providers/ollama.ts,
      apps/extension/src/lib/ai/runtime/webllm-offscreen-host.ts,
      apps/extension/src/lib/ai/dispatcher.test.ts,
    ]
key-decisions:
  - "Preserved stored Ollama root URL semantics and normalized to /api only inside the AI SDK adapter."
  - "Kept WebLLM lifecycle ownership in the offscreen host while routing text generation through a cached Browser AI model."
  - "Kept the runtime transport label as official-engine for compatibility while the generation path moved to the Browser AI wrapper."
patterns-established:
  - "Provider migration pattern: keep router, status, and settings seams project-owned while swapping only provider-internal model invocation."
  - "Offscreen Browser AI pattern: host owns initialization, warmup, unload, progress, and diagnostics around a cached AI SDK-compatible WebLLM model."
requirements-completed: [AISDK-01, AISDK-02, COMP-01]
duration: 28 min
completed: 2026-04-11
---

# Phase 14 Plan 01: Local and Browser Provider Migration Summary

**AI SDK-backed Ollama execution plus an offscreen-owned Browser AI WebLLM adapter wired into the existing translation contract**

## Performance

- **Duration:** 28 min
- **Started:** 2026-04-11T06:58:00Z (approx.)
- **Completed:** 2026-04-11T07:25:33Z
- **Tasks:** 2
- **Files modified:** 7

## Accomplishments

- Replaced the hand-rolled Ollama generation path with AI SDK `generateText` over `ollama-ai-provider-v2` while keeping endpoint inspection and selected-model behavior unchanged.
- Added a project-owned Browser AI WebLLM adapter and moved offscreen host execution onto a cached Browser AI model without changing host ownership, session metadata, or message protocol.
- Added dispatcher regression coverage for the WebLLM offscreen route and finished the full extension verification suite.

## Task Commits

No task commits were created in this execution.

Commit ownership was explicitly deferred to the orchestrator, so the worktree contains verified changes ready for orchestrator-owned commits.

## Files Created/Modified

- `apps/extension/package.json` - Added `ai`, `ollama-ai-provider-v2`, and `@browser-ai/web-llm` to the extension dependencies.
- `pnpm-workspace.yaml` - Added catalog entries required by the repo’s catalog-backed dependency workflow.
- `pnpm-lock.yaml` - Updated the lockfile for the new AI SDK and Browser AI provider packages.
- `apps/extension/src/lib/ai/providers/ollama.ts` - Swapped custom Ollama fetch logic for AI SDK model invocation while preserving root endpoint probing and model discovery.
- `apps/extension/src/lib/ai/runtime/browser-ai-webllm.ts` - Added the Browser AI WebLLM adapter helpers for model creation, generation, unload, and diagnostics.
- `apps/extension/src/lib/ai/runtime/webllm-offscreen-host.ts` - Switched the offscreen host from the project’s direct engine adapter to a cached Browser AI model while preserving host lifecycle and state semantics.
- `apps/extension/src/lib/ai/dispatcher.test.ts` - Added a regression test that asserts WebLLM translation still dispatches through the offscreen contract.

## Decisions Made

- Kept Ollama readiness probes and model listing project-owned instead of trying to force provider health checks through the AI SDK layer, because the extension’s readiness semantics are broader than invocation.
- Kept Browser AI model ownership in the offscreen host rather than moving WebLLM work into the background worker, preserving the existing lifecycle boundary from earlier phases.
- Preserved the existing `official-engine` runtime transport label to avoid unnecessary downstream contract churn in diagnostics and state consumers during this migration plan.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Added repo catalog entries for the new provider packages**

- **Found during:** Task 1
- **Issue:** The repo uses catalog-backed dependencies, so adding extension dependencies also required `pnpm-workspace.yaml` updates.
- **Fix:** Kept the Vite+ generated catalog entries for `ai`, `ollama-ai-provider-v2`, and later `@browser-ai/web-llm`.
- **Files modified:** `pnpm-workspace.yaml`, `apps/extension/package.json`, `pnpm-lock.yaml`
- **Verification:** `vp install`, `vp run extension#check`, `vp run extension#test`, `vp run extension#build`
- **Committed in:** Not committed in this execution

**2. [Rule 3 - Blocking] Adjusted Browser AI engine access to survive TypeScript private-field checks**

- **Found during:** Task 2
- **Issue:** The Browser AI package stores its underlying engine on class-private fields, which blocked direct typed access for host-owned unload and diagnostics.
- **Fix:** Wrapped that access in a project-owned adapter using indexed `unknown` casts so the offscreen host can keep unload and diagnostics ownership without changing runtime boundaries.
- **Files modified:** `apps/extension/src/lib/ai/runtime/browser-ai-webllm.ts`
- **Verification:** `vp run extension#check`, `vp run extension#test`, `vp run extension#build`
- **Committed in:** Not committed in this execution

---

**Total deviations:** 2 auto-fixed (2 blocking)
**Impact on plan:** Both changes were required to land the provider migration cleanly in this repo. No architectural scope expansion was needed.

## Issues Encountered

- `vp run extension#check` initially failed after the Browser AI adapter landed because TypeScript rejected direct access to the package’s private engine fields. This was fixed in the adapter layer and the full suite then passed.
- `vp run extension#build` still emits existing chunk-size and `url` externalization warnings from the WebLLM stack, but the build completes successfully. Those warnings were pre-existing and out of scope for this plan.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Phase 14 Plan 02 can now migrate remaining runtime call sites and compatibility checks onto the new provider internals without revisiting package selection or offscreen ownership.
- Manual verification is still needed later for live Ollama endpoint behavior and real browser-hosted WebLLM warmup flows, but there are no auth or architectural blockers for the next implementation step.

## Self-Check: PASSED

- Verified required files exist for this plan.
- Verified `vp run extension#check`, `vp run extension#test`, and `vp run extension#build` all pass on the final worktree.
- Git commit verification was intentionally skipped because commit ownership was delegated to the orchestrator for this execution.

_Phase: 14-local-and-browser-provider-migration_
_Completed: 2026-04-11_

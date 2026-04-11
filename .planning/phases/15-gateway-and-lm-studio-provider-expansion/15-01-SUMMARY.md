---
phase: 15-gateway-and-lm-studio-provider-expansion
plan: 01
subsystem: providers
tags: [ai-sdk, gateway, lmstudio, provider-settings, extension]
requires:
  - phase: 14-local-and-browser-provider-migration
    provides: managed AI provider seam, dispatcher execution metadata, and AI SDK-backed local/browser adapters
provides:
  - AI SDK-backed `gateway` and `lmstudio` managed providers
  - Disabled-by-default provider settings entries for Gateway and LM Studio
  - Translation-provider metadata and variant identity for the new provider ids
affects: [phase-15-plan-02, phase-16-anylang-bridge-and-routing-migration, phase-17-diagnostics-and-verification-closeout]
tech-stack:
  added: [@ai-sdk/openai-compatible]
  patterns: [managed ai provider adapters, registry-driven provider settings, provider-variant cache identity]
key-files:
  created:
    - apps/extension/src/lib/ai/providers/gateway.ts
    - apps/extension/src/lib/ai/providers/lmstudio.ts
    - apps/extension/src/lib/ai/providers/gateway.test.ts
    - apps/extension/src/lib/ai/providers/lmstudio.test.ts
    - apps/extension/src/lib/storage/settings.test.ts
    - apps/extension/src/lib/translation/providers/base.test.ts
  modified:
    - apps/extension/package.json
    - pnpm-workspace.yaml
    - pnpm-lock.yaml
    - apps/extension/src/lib/ai/types.ts
    - apps/extension/src/lib/ai/capabilities.ts
    - apps/extension/src/lib/ai/registry.ts
    - apps/extension/src/lib/ai/dispatcher.ts
    - apps/extension/src/lib/ai/dispatcher.test.ts
    - apps/extension/src/lib/storage/settings.ts
    - apps/extension/src/lib/translation/providers/base.ts
key-decisions:
  - "Gateway stays a single generic managed provider configured by base URL plus freeform model."
  - "LM Studio uses the shared providerSettings model with a prefilled local OpenAI-compatible endpoint and manual model entry."
  - "Translation-provider registry preserves gateway/lmstudio base and model variant segments for later routing and cache traceability."
patterns-established:
  - "Managed provider expansion: add provider id, dispatcher defaults, registry registration, adapter tests, then settings/translation metadata."
  - "Remote-capable providers remain explicit opt-in through providerSettings defaults rather than separate settings subtrees."
requirements-completed: [AISDK-03, AISDK-04, CONF-01]
duration: 13min
completed: 2026-04-11
---

# Phase 15 Plan 01: Gateway and LM Studio Provider Expansion Summary

**AI SDK-backed Gateway and LM Studio adapters, disabled-by-default provider settings, and registry metadata wired into the existing managed-provider contract**

## Performance

- **Duration:** 13 min
- **Started:** 2026-04-11T13:19:57Z
- **Completed:** 2026-04-11T13:32:52Z
- **Tasks:** 2
- **Files modified:** 16

## Accomplishments

- Added managed `gateway` and `lmstudio` AI providers behind the existing dispatcher, registry, and provider contract, including background `http-api` execution defaults.
- Installed `@ai-sdk/openai-compatible` for LM Studio, kept Gateway on the AI SDK `createGateway` entry point, and covered both adapters with readiness-focused tests.
- Extended provider settings and translation metadata so Gateway and LM Studio are visible as first-class providers while staying disabled by default and preserving local-first ordering until the user explicitly reorders them.

## Task Commits

Each task was committed atomically:

1. **Task 1: Add managed Gateway and LM Studio AI SDK adapters** - `9ac4ce8` (test), `ea10a69` (feat)
2. **Task 2: Register provider metadata and providerSettings defaults without promoting the new providers** - `bdb72a4` (test), `a7dc48f` (feat)

## Files Created/Modified

- `apps/extension/src/lib/ai/providers/gateway.ts` - AI SDK Gateway adapter with explicit base URL/model readiness checks.
- `apps/extension/src/lib/ai/providers/lmstudio.ts` - LM Studio OpenAI-compatible adapter with default local endpoint and offline/model gating.
- `apps/extension/src/lib/ai/dispatcher.ts` - Dispatcher metadata defaults for `gateway` and `lmstudio`, including LM Studio endpoint fallback.
- `apps/extension/src/lib/storage/settings.ts` - Disabled-by-default `providerSettings` entries for Gateway and LM Studio.
- `apps/extension/src/lib/translation/providers/base.ts` - Managed translation-provider metadata, registration order, and variant identity updates for the new provider ids.
- `apps/extension/src/lib/ai/dispatcher.test.ts`, `apps/extension/src/lib/ai/providers/gateway.test.ts`, `apps/extension/src/lib/ai/providers/lmstudio.test.ts`, `apps/extension/src/lib/storage/settings.test.ts`, `apps/extension/src/lib/translation/providers/base.test.ts` - RED/GREEN coverage for dispatcher metadata, adapter readiness, settings defaults, and registry metadata.

## Decisions Made

- Kept Gateway generic and model-agnostic instead of introducing vendor-specific remote provider ids.
- Used the existing `providerSettings` map for both providers, with common `enabled`, `transport`, `baseUrl`, and `model` fields only.
- Registered `lmstudio` as `local-server` and `gateway` as `remote-service`, and kept both disabled by default so Phase 15-02 can layer routing and UI behavior on stable ids without auto-promoting them.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Guarded translation metadata typing while the AI provider union expanded**

- **Found during:** Task 1 (Add managed Gateway and LM Studio AI SDK adapters)
- **Issue:** Widening `AiProviderId` broke `vp run extension#check` because `apps/extension/src/lib/translation/providers/base.ts` still typed its managed metadata map for the legacy provider set only.
- **Fix:** Added a narrow metadata lookup guard during Task 1 so the type-check could pass, then completed the real metadata entries and registration in Task 2.
- **Files modified:** `apps/extension/src/lib/translation/providers/base.ts`
- **Verification:** `vp run extension#check`, `vp run extension#test`
- **Committed in:** `ea10a69`, `a7dc48f`

---

**Total deviations:** 1 auto-fixed (1 blocking)
**Impact on plan:** The fix was required to keep Task 1 verifiable after the provider-id expansion. Final behavior still matches the original plan boundary.

## Issues Encountered

- Direct provider tests exposed a Vitest module-resolution mismatch on alias imports for adjacent AI runtime helpers. The new provider modules now import their local runtime helpers relatively, which kept the tests loadable without changing runtime behavior.
- `vp run extension#build` still emits the pre-existing `@mlc-ai/web-llm` browser `url` externalization warning and large-chunk warnings. The build succeeds; these warnings remain existing non-blocking debt outside this plan.

## User Setup Required

No separate `15-USER-SETUP.md` file was generated, but live usage still requires manual configuration in the extension's `Providers` settings:

- Gateway: enter a compatible gateway base URL and remote model id, then enable the provider.
- LM Studio: run the local OpenAI-compatible server, keep or adjust the default endpoint, enter a model id, then enable the provider.

## Next Phase Readiness

- Phase 15-02 can now integrate routing, summaries, and provider-order surfaces against stable `gateway` and `lmstudio` ids, truthful setup metadata, and disabled-by-default settings.
- No functional blockers remain for Plan 02. Only the pre-existing WebLLM build warnings remain as non-blocking context.

---

_Phase: 15-gateway-and-lm-studio-provider-expansion_
_Completed: 2026-04-11_

## Self-Check: PASSED

- Found `.planning/phases/15-gateway-and-lm-studio-provider-expansion/15-01-SUMMARY.md`
- Found task commits `9ac4ce8`, `ea10a69`, `bdb72a4`, and `a7dc48f` in git history

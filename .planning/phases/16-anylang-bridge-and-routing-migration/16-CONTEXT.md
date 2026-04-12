# Phase 16: AnyLang Bridge and Routing Migration - Context

**Gathered:** 2026-04-12
**Status:** Ready for planning

<domain>
## Phase Boundary

This phase rewires `anylang` and the fallback routing path to consume the project-owned unified translation contract instead of keeping separate LLM request implementations. The phase must preserve provider context, batching behavior, cache identity, and route-trace correctness without broadening scope into a general cleanup of every `anylang` adapter.

</domain>

<decisions>
## Implementation Decisions

### Bridge ownership

- **D-01:** LLM-facing `anylang` adapters should become thin consumers of the unified translation contract instead of owning provider-specific LLM invocation logic.
- **D-02:** `anylang` may keep translator-specific metadata, pair-support logic, and adapter-facing shaping where useful, but project-owned runtime code should own actual provider execution.
- **D-03:** Direct LLM fetcher ownership in `anylang`-facing adapters should be removed or reduced to compatibility glue only when needed for migration safety.

### Provider context pinning

- **D-04:** Once an `anylang` adapter resolves a provider context for a call, `providerId + transport + baseUrl + model` should be treated as a hard pin for that call path.
- **D-05:** The router may still choose the provider before invocation, and page-level fast fallback may still occur after a hard provider failure, but the bridge itself must not silently swap providers mid-call.
- **D-06:** Route traces and cache identity must continue to reflect the exact pinned provider variant that actually executed.

### Phase scope for legacy adapters

- **D-07:** Phase 16 should focus on the LLM-facing `anylang` bridge and routing migration only.
- **D-08:** Classic `anylang` adapters such as `libretranslate` should remain separate adapters in this phase unless a narrow compatibility change is required by the new bridge.
- **D-09:** Broader `anylang` adapter normalization or cleanup is deferred to later work and must not expand this phase beyond the roadmap goal.

### the agent's Discretion

- Exact contract method names, helper boundaries, and file/module layout for the bridge.
- Whether temporary compatibility wrappers are kept for one phase or removed immediately, as long as execution ownership moves to the unified contract.
- Whether existing `anylang` batch scheduling remains as an internal implementation detail temporarily while project-owned cache and route identity stay authoritative.

</decisions>

<canonical_refs>

## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Milestone and phase scope

- `.planning/PROJECT.md` — Milestone goal, `Native First` boundary, and the rule that remote-capable providers remain fallback-only and explicitly opt-in.
- `.planning/REQUIREMENTS.md` — Phase 16 requirements `ANYL-01`, `ANYL-02`, and `TRANS-03`, plus compatibility constraints that route traces and provider context remain truthful.
- `.planning/ROADMAP.md` — Phase 16 goal, success criteria, and the two-plan split between bridge migration and routing or cache migration.
- `.planning/STATE.md` — Current milestone state and the explicit pending todo for `anylang`, routing, batching, and cache identity migration.

### Locked prior decisions

- `.planning/phases/13-unified-ai-sdk-contract-foundation/13-CONTEXT.md` — Locked decision that `anylang` becomes a consumer of the unified translation contract and must preserve provider context rather than owning provider invocation semantics.
- `.planning/phases/15-gateway-and-lm-studio-provider-expansion/15-CONTEXT.md` — Locked decision that provider identity should preserve endpoint and model segments for routing, cache identity, and truthful summaries.

### Unified contract and provider registry seam

- `apps/extension/src/lib/translation/providers/base.ts` — Registered provider registry, managed-provider wrappers, variant identity logic, and the current point where `anylang` adapters still sit beside managed providers.
- `apps/extension/src/lib/translation/provider-status.ts` — Provider-scoped context building and the managed translation execution helpers consumed by pipeline and router code.
- `apps/extension/src/lib/translation/router.ts` — Route selection, provider context construction, transport-policy handling, and attempt trace semantics that must remain correct after migration.
- `apps/extension/src/lib/translation/pipeline.ts` — Page fallback execution path, offscreen batch delegation rules, fast fallback behavior, and latest route trace construction.
- `apps/extension/src/lib/translation/types.ts` — Latest route trace shape and the observable fields that must remain truthful after bridge migration.

### Existing `anylang` bridge seam

- `apps/extension/src/lib/translation/providers/anylang/base.ts` — Current `anylang` provider factory, translator ownership, transport resolution, and batch hook seam.
- `apps/extension/src/lib/translation/providers/anylang/chatgpt.ts` — Current LLM-facing `anylang` adapter that still owns direct gateway fetcher behavior and model/base URL shaping.
- `apps/extension/src/lib/translation/providers/anylang/scheduler.ts` — Current `anylang` scheduler-backed batch executor and its internal cache namespace behavior.
- `apps/extension/src/lib/translation/providers/anylang/libretranslate.ts` — Example of a classic `anylang` adapter that should remain outside the main Phase 16 migration scope unless compatibility requires otherwise.
- `apps/extension/src/lib/translation/providers/anylang/transport-policy.ts` — Existing `anylang` transport-policy seam that routing still consults.

### Unified AI execution seam

- `apps/extension/src/lib/ai/dispatcher.ts` — Central execution provider ref resolution for `providerId`, `transport`, `baseUrl`, `model`, and host selection.
- `apps/extension/src/lib/ai/use-cases/translation.ts` — Existing higher-level AI translation use case and current fallback behavior that should not become a competing routing owner.
- `apps/extension/src/lib/messaging/offscreen-handlers.ts` — Offscreen batch and managed-provider task handling used by fallback translation.

</canonical_refs>

<code_context>

## Existing Code Insights

### Reusable Assets

- `apps/extension/src/lib/translation/providers/base.ts`: already centralizes provider registration, managed AI provider wrapping, and provider variant identity via transport/base/model segments.
- `apps/extension/src/lib/translation/provider-status.ts`: already exposes project-owned helpers for single-text and batch translation through registered providers.
- `apps/extension/src/lib/ai/dispatcher.ts`: already resolves a concrete execution provider ref with host, transport, base URL, and model, making it the strongest seam for hard provider-context pinning.
- `apps/extension/src/lib/translation/pipeline.ts`: already records latest route traces and performs fast fallback only after an actual provider failure, which fits the locked pinning decision.

### Established Patterns

- Project-owned routing and policy code decides provider selection before execution; adapter packages should not own cross-provider fallback behavior.
- Provider identity is already treated as variant-aware through transport/base/model segmentation, especially for `gateway`, `lmstudio`, and `chatgpt`-style paths.
- Heavy or batch translation can move through offscreen execution, but route-trace ownership remains in project runtime code.
- Compatibility-first migration is preferred: stable provider ids and observable route semantics matter more than aggressive cleanup.

### Integration Points

- The Phase 16 bridge should connect `anylang` LLM-facing adapters to `translateWithManagedTranslationProvider` / `translateBatchWithManagedTranslationProvider` or an equivalent project-owned contract seam.
- Routing must continue to build provider-scoped context in `router.ts` and pass that same context through pipeline execution without mid-call provider swapping.
- Cache identity and route traces must keep using the actual executing provider variant from `providers/base.ts` and `translation/types.ts`.
- Classic `anylang` adapters can remain registered providers, but they should not pull the LLM-facing migration back toward split execution ownership.

</code_context>

<specifics>
## Specific Ideas

- Treat the bridge as "adapter metadata in `anylang`, execution in the project runtime."
- Preserve explicit `providerId + transport + baseUrl + model` identity all the way from adapter bridge input through route traces and cache keys.
- Keep Phase 16 tight on the roadmap goal instead of turning it into a full `anylang` provider normalization pass.

</specifics>

<deferred>
## Deferred Ideas

- Broader normalization of classic `anylang` adapters such as `libretranslate` onto the unified contract belongs to a later phase.
- Any wider `anylang` package cleanup that is not required for LLM-facing bridge migration is deferred.

</deferred>

---

_Phase: 16-anylang-bridge-and-routing-migration_
_Context gathered: 2026-04-12_

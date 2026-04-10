# Phase 13: Unified AI SDK Contract Foundation - Context

**Gathered:** 2026-04-10
**Status:** Ready for planning

<domain>
## Phase Boundary

This phase defines the project-owned AI SDK contract and runtime ownership boundaries that later phases will build on. It does not add new user-facing features or broaden provider scope; it locks how unified LLM provider access, translation access, execution dispatch, and compatibility boundaries should be structured so downstream phases can migrate concrete providers safely.

</domain>

<decisions>
## Implementation Decisions

### Contract layering

- **D-01:** Keep a two-layer design: a general LLM provider layer plus a separate translation contract layer.
- **D-02:** The general LLM provider layer should own provider-level capabilities such as `generate`, `translate`, and provider status.
- **D-03:** The translation contract layer should continue to own routing, policy gating, pair support, batching, traceability, and fallback-oriented behavior rather than collapsing everything into a single provider abstraction.

### Execution boundary

- **D-04:** Introduce one project-owned execution and dispatch entry point for AI SDK-backed work, but allow different execution hosts underneath it.
- **D-05:** `webllm` should remain able to use an offscreen-hosted execution path because browser runtime lifecycle and heavy work are already modeled that way.
- **D-06:** Network-backed providers such as `ollama`, `gateway`, and `lmstudio` may execute through background or another centralized dispatcher, but they should not each keep bespoke call paths once the new entry point exists.

### Anylang bridge shape

- **D-07:** `anylang` should call the project-owned unified translation contract rather than keeping provider-specific LLM request paths.
- **D-08:** The `anylang` bridge must preserve provider context such as model, endpoint, and transport-related execution hints when it invokes the unified contract.
- **D-09:** This phase should treat `anylang` as an adapter consumer of the unified contract, not as the owner of provider invocation semantics.

### Migration compatibility

- **D-10:** Keep existing public provider identifiers and compatibility-facing settings names such as `ollama` and `webllm` during this foundation phase.
- **D-11:** Preserve existing diagnostics labels, route trace semantics, and debug-action-facing provider names during the contract migration.
- **D-12:** Internal implementation may be restructured aggressively, but outward compatibility should be favored over naming cleanup in this phase.

### the agent's Discretion

- Exact TypeScript naming for the new contract interfaces and helpers.
- Whether the unified execution entry point is implemented as one dispatcher module or a thin set of orchestrated helpers.
- How much intermediate compatibility glue is kept temporarily versus replaced immediately, as long as the decisions above remain true.

</decisions>

<canonical_refs>

## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Milestone and phase scope

- `.planning/PROJECT.md` — Current milestone goal, hard constraints, and locked product boundaries for AI SDK unification.
- `.planning/REQUIREMENTS.md` — Phase 13 requirements (`TRANS-01`, `TRANS-02`, `CONF-03`) and milestone-wide compatibility constraints.
- `.planning/ROADMAP.md` — Phase 13 goal, dependency order, and success criteria.
- `.planning/STATE.md` — Current milestone state and pending todo context.

### Existing AI provider seam

- `apps/extension/src/lib/ai/types.ts` — Current AI provider contract, provider state model, and generate/translate interfaces.
- `apps/extension/src/lib/ai/facade.ts` — Current provider fallback semantics for general AI calls.
- `apps/extension/src/lib/ai/registry.ts` — Current provider registration and priority lookup flow.

### Existing translation runtime seam

- `apps/extension/src/lib/translation/providers/base.ts` — Current translation provider registry and the AI-provider-to-translation-provider wrapper seam.
- `apps/extension/src/lib/translation/provider-status.ts` — Current provider-scoped context building, lifecycle tasks, and translation execution helpers.
- `apps/extension/src/lib/translation/router.ts` — Current routing, policy gating, and provider priority behavior that must survive the contract shift.
- `apps/extension/src/lib/translation/pipeline.ts` — Current page fallback execution path that consumes the translation runtime.

### Existing execution and settings boundaries

- `apps/extension/src/lib/messaging/protocol.ts` — Current offscreen task protocol and message payload contracts.
- `apps/extension/src/lib/messaging/offscreen-handlers.ts` — Current offscreen execution ownership, especially the WebLLM-specialized path.
- `apps/extension/src/lib/messaging/background-handlers.ts` — Current background dispatch role and message ownership boundary.
- `apps/extension/src/lib/storage/settings.ts` — Current provider settings model, compatibility aliases, and transport/model/base URL storage.
- `apps/extension/src/lib/debug/actions.ts` — Current debug-facing provider ids and labels that should stay compatible in this phase.

### Existing anylang bridge

- `apps/extension/src/lib/translation/providers/anylang/base.ts` — Current `anylang` adapter base and translator invocation boundary.
- `apps/extension/src/lib/translation/providers/anylang/scheduler.ts` — Current batch scheduling and cache-aware adapter execution pattern.

[If external implementation docs are needed, use the official AI SDK provider docs and the `anylang` package docs named in milestone discussion. The project does not currently mirror those references into repo-local spec files.]

</canonical_refs>

<code_context>

## Existing Code Insights

### Reusable Assets

- `apps/extension/src/lib/ai/types.ts`: already defines a compact general AI provider contract that can be evolved rather than replaced wholesale.
- `apps/extension/src/lib/translation/providers/base.ts`: already contains a wrapper seam from AI providers into translation providers; this is the strongest existing bridge point for the new contract layering.
- `apps/extension/src/lib/translation/provider-status.ts`: already centralizes provider-scoped translation context and managed execution helpers.
- `apps/extension/src/lib/messaging/offscreen-handlers.ts`: already centralizes offscreen task handling and exposes where WebLLM currently diverges from the rest of the providers.
- `apps/extension/src/lib/storage/settings.ts`: already has a registry-driven `providerSettings` map and backward-compatible per-provider aliases.

### Established Patterns

- The extension keeps heavy or browser-runtime-sensitive work out of visible UI surfaces and routes it through background or offscreen boundaries.
- Translation routing and policy decisions live in project-owned runtime code rather than in adapter packages.
- Provider compatibility and settings stability matter: several runtime, debug, summary, and dashboard paths still key off stable provider ids.
- The existing runtime favors wrappers and adapters over letting third-party packages define app ownership boundaries directly.

### Integration Points

- The new unified contract must plug into `AiFacade`, provider registration, and translation-provider wrapping without breaking route selection.
- The new execution entry point must sit above current background or offscreen dispatch so later providers can share one orchestration seam.
- `anylang` integration should connect at the translation-contract boundary, not by reaching directly into concrete provider implementations.
- Settings, diagnostics, and debug action mappings are early compatibility checkpoints; changing them casually would widen migration scope.

</code_context>

<specifics>
## Specific Ideas

- The preferred shape is “general LLM provider contract plus translation contract,” not a translation-only abstraction.
- The desired execution model is “one dispatch entry point, multiple concrete hosts underneath.”
- `anylang` should become a consumer of the project contract, not a competing provider invocation path.
- Existing provider ids and user-visible labels should remain stable during the foundation phase even if internals are reorganized.

</specifics>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope.

</deferred>

---

_Phase: 13-unified-ai-sdk-contract-foundation_
_Context gathered: 2026-04-10_

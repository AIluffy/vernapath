# Phase 7: AnyLang Adapter Integration - Context

**Gathered:** 2026-04-05
**Status:** Ready for planning

<domain>
## Phase Boundary

Add curated `anylang`-backed translation providers and batch execution behind the shared translation runtime introduced in Phase 6. This phase proves that classic translator adapters and LLM-backed translator adapters can run under the same runtime contract, with explicit transport policy and scheduler-backed batch handling. It does not yet replace the page DOM engine or ship full user-facing provider configuration.

</domain>

<decisions>
## Implementation Decisions

### Curated Provider Rollout

- **D-01:** Phase 7 uses a curated rollout rather than broad provider coverage. The goal is to validate the adapter model, not to expose every `anylang` translator in one phase.
- **D-02:** The initial provider set must include exactly two representative `anylang` adapter shapes: one classic translator and one LLM-backed translator.
- **D-03:** The initial classic translator should be a `LibreTranslate`-style adapter. The initial LLM-backed translator should be one `ChatGPT`- or `Gemini`-style adapter, not both at once.

### LLM Provider Security and Transport Posture

- **D-04:** LLM-backed `anylang` providers are allowed in Phase 7 only as advanced or experimental fallback providers, not as the default recommended path.
- **D-05:** Secret-bearing remote providers must be modeled as `http-api`-recommended transports even if a browser-direct path is technically possible.
- **D-06:** Browser-direct execution for credentialed LLM providers may exist only as an explicit opt-in path; routing and diagnostics must make the risk and non-default status obvious.

### Batching and Scheduler Boundary

- **D-07:** `anylang` owns translator implementation details, batching primitives, cache decorators, and custom fetcher integration for its adapters.
- **D-08:** Phase 7 should route `anylang` providers through scheduler-backed `translateBatch` execution instead of per-text translation loops.
- **D-09:** Existing non-`anylang` providers (`ollama`, `wasm-nmt`, `webllm`) keep their current batch behavior for now. Phase 7 must not rewrite every provider execution path just to adopt `anylang`.
- **D-10:** Offscreen execution remains the heavy-work bridge, but provider-specific batching policy belongs inside the provider adapter/executor boundary rather than inside the page pipeline.

### Routing and Default Priority

- **D-11:** New `anylang` providers must not weaken `Native First`; they stay fallback-only and do not participate when native switching succeeds.
- **D-12:** Newly added `anylang` providers default below the current local-first providers in priority order unless the user explicitly changes the order later.
- **D-13:** Routing must be able to explain when an `anylang` provider was skipped because transport, policy, credentials, or browser constraints made it unsuitable.

### the agent's Discretion

- Which single LLM-backed translator is the best first representative for Phase 7, as long as it fits the security posture above.
- Exact adapter/module split between shared runtime code and extension-local execution glue.
- Exact scheduler/cache wrapper composition for `anylang` adapters, as long as batch execution stops degrading into one request per node.

</decisions>

<specifics>
## Specific Ideas

- Treat `anylang` as an adapter and execution primitive layer, not as the owner of routing policy or user-facing provider identity.
- Keep the current extension product shape intact: no chat UI, no copilot mode, no remote-first translation posture.
- Use Phase 7 to prove two shapes of adapters cleanly before expanding provider coverage in later work.

</specifics>

<canonical_refs>

## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Milestone and phase scope

- `.planning/PROJECT.md` — milestone goal, native-first constraint, and current provider-expansion boundaries.
- `.planning/REQUIREMENTS.md` — `TRN-01`, `TRN-02`, and `TRN-03` define the acceptance boundary for Phase 7.
- `.planning/ROADMAP.md` — Phase 7 goal, success criteria, and dependency boundary with Phase 6 and Phase 8.
- `.planning/phases/06-provider-runtime-foundation/06-CONTEXT.md` — locked runtime and transport decisions that Phase 7 must build on.
- `apps/extension/AGENTS.md` — extension architecture, verification, and import constraints.

### Existing runtime and execution surfaces

- `packages/translation-runtime/src/types.ts` — canonical provider contract, transport categories, and batch interfaces that `anylang` adapters must satisfy.
- `packages/translation-runtime/src/registry.ts` — registry pattern that new adapters must register into.
- `apps/extension/src/lib/translation/providers/base.ts` — current extension registry bridge and adapter surface for registered providers.
- `apps/extension/src/lib/translation/router.ts` — provider priority and route-trace logic that must remain explainable as new adapters arrive.
- `apps/extension/src/lib/translation/provider-status.ts` — provider enablement, context-building, and managed execution helpers.
- `apps/extension/src/lib/translation/pipeline.ts` — current page fallback pipeline that still decides when batch/offscreen execution happens.
- `apps/extension/src/lib/messaging/offscreen-handlers.ts` — current offscreen execution bridge where transport-aware batch execution is centralized.
- `apps/extension/src/lib/storage/settings.ts` — current provider priority defaults and normalization behavior that new providers must fit without breaking existing defaults.

### Prior milestone research

- `.planning/research/ARCHITECTURE.md` — recommended ownership split between `anylang`, project runtime, and upcoming `domtranslator`.
- `.planning/research/PITFALLS.md` — known risks around browser-direct providers, secrets, transport policy, and cache/batch semantics.

</canonical_refs>

<code_context>

## Existing Code Insights

### Reusable Assets

- `packages/translation-runtime/src/types.ts`: already defines `translateBatch`, transport categories, setup requirements, and provider context; Phase 7 should extend through this contract instead of adding parallel types.
- `apps/extension/src/lib/translation/providers/base.ts`: already bridges provider registry entries into the extension and is the natural insertion point for new curated adapters.
- `apps/extension/src/lib/messaging/offscreen-handlers.ts`: already centralizes heavy translation execution and can host transport-aware `anylang` batch dispatch without pushing more work into the content script.

### Established Patterns

- The extension remains `Native First`; translation providers are fallback infrastructure, not the primary path.
- Provider routing and diagnostics are expected to explain why a provider was selected or skipped; new adapters must preserve that traceability.
- Current pipeline-level batch behavior is still partly hard-coded by provider transport and batch size, so Phase 7 should move scheduler logic downward into adapter execution rather than spread more heuristics across the pipeline.

### Integration Points

- New `anylang` adapters need to register through the shared provider registry and expose truthful metadata for transport, setup, and capabilities.
- Routing needs transport/policy-aware skip reasons for remote or credentialed providers.
- Offscreen batch execution needs a new adapter-aware execution boundary so `translation.batch` can call scheduler-backed translators without reintroducing provider-name special cases.
- Settings defaults should continue to prefer existing local providers until later UX work exposes more explicit provider management.

</code_context>

<deferred>
## Deferred Ideas

- Broad provider coverage across the full `anylang` catalog belongs to a later phase or backlog item after the curated rollout is validated.
- Full user-facing provider setup, ordering UI, transport selection, and privacy guidance belong to Phase 9.
- Persistent DOM translation, restore semantics, and mutation/lazy scheduling via `domtranslator` belong to Phase 8.
- A production-grade hosted `http-api` gateway belongs to a later milestone after the transport boundary is proven.

</deferred>

---

_Phase: 07-anylang-adapter-integration_
_Context gathered: 2026-04-05_

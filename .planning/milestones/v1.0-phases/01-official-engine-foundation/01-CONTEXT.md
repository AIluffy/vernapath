# Phase 1: Official Engine Foundation - Context

**Gathered:** 2026-03-28
**Status:** Ready for planning

<domain>
## Phase Boundary

Replace the current placeholder-style WebLLM hookup with a production-grade official engine foundation for the extension. This phase delivers the formal engine boundary, the runtime state machine, and the provider-facing contract needed to initialize, represent, and recover WebLLM truthfully. It does not add chat UI, multi-model orchestration, or Phase 2's full host/cache expansion.

</domain>

<decisions>
## Implementation Decisions

### Engine boundary

- **D-01:** Use a three-layer boundary: official WebLLM `MLCEngine` at the bottom, a thin engine adapter in the middle, and a runtime facade above it for provider-facing lifecycle/state operations.
- **D-02:** Keep direct WebLLM API details out of provider/use-case modules. `apps/extension/src/lib/ai/providers/webllm.ts` should talk to the runtime facade, not to raw engine methods.
- **D-03:** Phase 1 should solve more than "dependency swap". The adapter/runtime split must already be reusable by later detection and translation phases.

### Model policy

- **D-04:** Phase 1 supports a single user-configurable default model only, using the existing `preferredWebllmModel` setting as the source of truth.
- **D-05:** Do not introduce per-task model selection, multi-model reload orchestration, or model profiles in this phase.
- **D-06:** The default model setting remains user-visible and persisted through the existing settings/dashboard path.

### Placeholder exit strategy

- **D-07:** Remove placeholder transport from the production path. The runtime should either hold a real official engine instance or expose a truthful non-ready/error state.
- **D-08:** Do not preserve fake-ready behavior just to keep old call sites passing. If the real engine is unavailable, callers should see accurate unsupported/download-required/error semantics.

### Runtime state contract

- **D-09:** Normalize WebLLM runtime state around an explicit lifecycle contract: `unsupported`, `download-required`, `initializing`, `warming-up`, `ready`, and `error`.
- **D-10:** Phase 1 should capture initialization progress in the runtime layer so downstream summaries and controls can reflect meaningful progress instead of a generic "checking" state.
- **D-11:** State persistence remains part of the foundation. The runtime snapshot must stay aligned with real engine truth and never claim readiness when no real engine exists.

### the agent's Discretion

- File naming inside `apps/extension/src/lib/ai/runtime/` as long as it follows existing repo conventions.
- Exact TypeScript shape of progress payloads and internal adapter helpers.
- Whether `initializing` and `warming-up` are stored as distinct runtime fields, derived UI labels, or both, as long as the externally observable contract stays explicit.

</decisions>

<canonical_refs>

## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Project and phase scope

- `.planning/PROJECT.md` — Project principles, non-negotiables, and current WebLLM upgrade intent
- `.planning/REQUIREMENTS.md` — Phase 1 requirements `RUNTIME-01` to `RUNTIME-03`
- `.planning/ROADMAP.md` — Phase 1 goal, success criteria, and plan boundaries
- `.planning/STATE.md` — Current project focus and carry-forward constraints

### Extension architecture and guardrails

- `apps/extension/AGENTS.md` — Extension-specific source layout, import rules, Native First guardrails, and verification expectations
- `.planning/codebase/ARCHITECTURE.md` — Existing browser-context split, provider/offscreen flow, and shared runtime boundaries
- `.planning/codebase/CONVENTIONS.md` — Naming, import, error-handling, and module-boundary conventions
- `.planning/codebase/STRUCTURE.md` — Where new runtime/provider code should live
- `README.md` — Product positioning that keeps WebLLM as enhancement rather than the main path
- `docs/architecture.md` — Existing architecture narrative for translation/provider orchestration

### Current WebLLM integration points

- `apps/extension/src/lib/ai/runtime/webllm-runtime.ts` — Current mixed runtime/engine/placeholder implementation to replace
- `apps/extension/src/lib/ai/providers/webllm.ts` — Current provider contract and preferred model integration
- `apps/extension/src/lib/storage/settings.ts` — Existing `preferredWebllmModel`, enablement, and auto-warmup settings
- `apps/extension/src/lib/storage/state.ts` — Persisted WebLLM runtime snapshot storage
- `apps/extension/src/lib/messaging/offscreen-handlers.ts` — Existing provider initialize/warmup task host
- `apps/extension/src/lib/messaging/protocol.ts` — Existing offscreen task contract for provider lifecycle requests
- `apps/extension/src/lib/shared/runtime-summary.ts` — Current dashboard action flow for initialize/warmup
- `apps/extension/src/lib/shared/provider-summary.ts` — Current provider summary and capability rendering

</canonical_refs>

<code_context>

## Existing Code Insights

### Reusable Assets

- `apps/extension/src/lib/storage/settings.ts`: Already owns `preferredWebllmModel`, `webllmEnabled`, and `webllmAutoWarmup`, so Phase 1 should reuse this settings surface rather than invent a new config store.
- `apps/extension/src/lib/storage/state.ts`: Already persists `StoredWebLlmRuntimeState`, making it the natural place to keep the new truthful runtime snapshot.
- `apps/extension/src/lib/messaging/offscreen-handlers.ts`: Already handles `provider.initialize` and `provider.warmup`, so it is the existing bridge to preserve while foundation code is rebuilt.
- `apps/extension/src/lib/shared/runtime-summary.ts`: Already exposes initialize/warmup actions to dashboard surfaces.
- `apps/extension/src/lib/shared/provider-summary.ts`: Already renders per-provider state, pair support, and action availability.

### Established Patterns

- Shared extension logic belongs under `apps/extension/src/lib/*` and should use `~/*` imports.
- Low-level runtime modules return structured state and message details instead of burying failures.
- UI surfaces are not the place for heavy logic; browser/runtime/provider logic stays in `lib`, `background`, or `offscreen`.
- Logging and diagnostics are centralized rather than ad hoc.

### Integration Points

- The rebuilt foundation must plug into `apps/extension/src/lib/ai/providers/webllm.ts` without changing the repo's provider registry direction.
- The runtime snapshot must continue flowing through `apps/extension/src/lib/storage/state.ts` into `runtime-summary` and `provider-summary`.
- Offscreen lifecycle tasks and dashboard actions should keep working against the new runtime contract, even if internal implementation is reorganized.

</code_context>

<specifics>
## Specific Ideas

- Favor a clean adapter/facade split immediately so later phases do not have to undo a second "temporary" WebLLM integration.
- Keep model handling intentionally narrow in Phase 1: one configured default model, one truthful engine instance, one explicit lifecycle.
- Treat placeholder behavior as technical debt to remove, not something to preserve behind compatibility flags.

</specifics>

<deferred>
## Deferred Ideas

- Per-task or multi-model selection — belongs to later capability expansion after foundation is stable
- `CreateServiceWorkerMLCEngine` persistence path — explicitly deferred until after the existing offscreen path is proven sufficient
- Embeddings, reranker, and other non-chat extended capabilities — future phases only

</deferred>

---

_Phase: 01-official-engine-foundation_
_Context gathered: 2026-03-28_

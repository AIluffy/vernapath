# Phase 6: Provider Runtime Foundation - Context

**Gathered:** 2026-04-05 (assumptions mode)
**Status:** Ready for planning

<domain>
## Phase Boundary

Replace the hard-coded translation provider model with a shared, transport-aware runtime contract that existing providers can register into. This phase establishes the provider registry, metadata model, and migration boundary for current `ollama`, `wasm-nmt`, and `webllm` behavior. It does not yet add new third-party providers or ship a hosted Web API execution path.

</domain>

<decisions>
## Implementation Decisions

### Provider Identity and Registration

- **D-01:** Provider identity is registry-driven and string-based. Hard-coded union types must stop being the system of record for translation providers.
- **D-02:** Only registered providers are executable. Dynamic ids are allowed in data models, but runtime execution still requires curated registry metadata.
- **D-03:** Settings, routing, messaging, and summaries must consume provider metadata from the shared registry instead of maintaining separate provider option lists.

### Shared Runtime Boundary

- **D-04:** Introduce a shared translation runtime package at `packages/translation-runtime/` so the provider contract can be reused by the extension runtime and a future Web API surface.
- **D-05:** Browser-specific orchestration remains in the extension app, but provider contracts, metadata, status models, and execution interfaces move behind the shared runtime boundary.

### Transport Model

- **D-06:** Phase 6 defines transport-aware metadata now, with explicit support for `local-runtime`, `browser-direct`, and `http-api` as transport categories.
- **D-07:** Phase 6 does not implement a full Web API execution path. It only establishes the abstractions and policy hooks needed so later phases can add `http-api` providers without refactoring the contract again.
- **D-08:** Routing and diagnostics must be able to explain transport-based allow/deny decisions consistently, even when a transport is not yet implemented for execution.

### Existing Provider Migration Strategy

- **D-09:** Existing `ollama`, `wasm-nmt`, and `webllm` providers are migrated through adapters over the new contract rather than rewritten from scratch.
- **D-10:** Provider-specific lifecycle and readiness behavior may remain inside each adapter, but the translation pipeline must call a unified provider contract instead of branching on provider names.
- **D-11:** Offscreen execution, status checks, and batch routing should be normalized behind the new provider contract so current behavior keeps working during the migration.

### the agent's Discretion

- Exact TypeScript naming for provider capability fields, setup requirement shapes, and registry helpers.
- Whether lightweight compatibility helpers remain temporarily in extension-local code during migration, as long as the shared runtime becomes the canonical source.
- Internal file/module split inside `packages/translation-runtime/`, as long as downstream phases can reuse the contract cleanly.

</decisions>

<canonical_refs>

## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Milestone and phase scope

- `.planning/PROJECT.md` — milestone objective, native-first constraints, and non-goals for provider expansion.
- `.planning/REQUIREMENTS.md` — `PRV-01`, `PRV-02`, and `PRV-03` define the acceptance boundary for Phase 6.
- `.planning/ROADMAP.md` — Phase 6 goal, success criteria, and dependency boundary for later `anylang` and `domtranslator` phases.
- `apps/extension/AGENTS.md` — extension-specific architectural constraints, import rules, and verification expectations.

### Existing provider model and migration targets

- `apps/extension/src/lib/translation/providers/base.ts` — current hard-coded provider id/types and status model that must be replaced.
- `apps/extension/src/lib/translation/router.ts` — current routing assumptions and provider-priority logic tied to concrete provider ids.
- `apps/extension/src/lib/translation/provider-status.ts` — current provider enablement and status flow that should move behind the shared runtime contract.
- `apps/extension/src/lib/translation/pipeline.ts` — current execution pipeline and provider-specific branching that must be normalized.
- `apps/extension/src/lib/messaging/protocol.ts` — current offscreen protocol payloads that encode fixed provider assumptions.
- `apps/extension/src/lib/messaging/offscreen-handlers.ts` — current translation batch execution branching by provider type.
- `apps/extension/src/lib/storage/settings.ts` — current provider normalization and priority storage that must become registry-driven.
- `apps/extension/src/lib/shared/runtime-summary.ts` — current dashboard/runtime summary provider option lists that must stop assuming a fixed provider set.

</canonical_refs>

<code_context>

## Existing Code Insights

### Reusable Assets

- `apps/extension/src/lib/translation/router.ts`: already centralizes provider selection and can become the first consumer of registry metadata.
- `apps/extension/src/lib/translation/provider-status.ts`: already separates status resolution from execution and is a natural seam for a shared provider status contract.
- `apps/extension/src/lib/messaging/offscreen-handlers.ts`: already owns heavy execution in offscreen context and can become a transport/executor bridge instead of a provider-name switchboard.
- `apps/extension/src/lib/shared/provider-summary.ts` and `apps/extension/src/lib/shared/runtime-summary.ts`: useful consumers for validating that provider metadata is expressive enough for diagnostics and UI.

### Established Patterns

- The extension is `Native First`; translation remains a fallback path and must not disturb the native-switching flow.
- Heavy runtime work is already routed through background/offscreen messaging instead of content scripts; the new runtime should preserve that separation.
- Current code relies on typed status summaries, routing traces, and settings normalization. The new contract has to preserve explainability, not just execution.

### Integration Points

- Translation provider registration must plug into routing, status collection, settings normalization, and debug summary generation.
- Offscreen task payloads need a provider-contract-aware execution layer so `translation.batch` and provider lifecycle tasks stop branching on concrete provider ids.
- Existing provider adapters for `ollama`, `webllm`, and `wasm-nmt` will be the migration bridge that proves the runtime contract before `anylang` is introduced in Phase 7.

</code_context>

<specifics>
## Specific Ideas

No specific product-style requirements beyond the locked decisions above. Standard pragmatic architecture is acceptable as long as it keeps the current providers working and avoids a second refactor when `anylang` and future Web API transports are added.

</specifics>

<deferred>
## Deferred Ideas

- Full `anylang` provider adapter set and scheduler-backed batching belong to Phase 7.
- Persistent `domtranslator` page engine belongs to Phase 8.
- User-facing provider configuration, privacy guidance, and secrets setup belong to Phase 9.
- Hosted or gateway-backed Web API execution belongs to a later phase built on top of the transport abstraction defined here.

</deferred>

---

_Phase: 06-provider-runtime-foundation_
_Context gathered: 2026-04-05_

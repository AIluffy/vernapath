# Phase 9: Provider UX, Security, and Policy - Context

**Gathered:** 2026-04-06
**Status:** Ready for planning

<domain>
## Phase Boundary

Expand the extension's settings, dashboard, and provider policy surfaces so dynamic providers can be configured, ordered, and explained without weakening `Native First`. This phase covers provider enablement UX, provider-specific setup fields, remote-provider privacy/security guidance, and routing-policy guardrails. It does not add new providers, replace the DOM engine, or build the hosted Web API service itself.

</domain>

<decisions>
## Implementation Decisions

### Settings Surface Split

- **D-01:** Provider-specific configuration lives under the `Providers` section. This section owns provider enablement, transport, setup state, base URL, model, and risk/setup messaging.
- **D-02:** Routing-level behavior stays under `Translation & Fallback`. This section owns fallback priority, auto-fallback behavior, and quality or strategy controls.
- **D-03:** Provider details must not be scattered back across `General`, `Language`, or `Diagnostics`. Phase 9 should make the provider control model more centralized, not more fragmented.

### Dynamic Configuration Model

- **D-04:** Phase 9 should use a registry-driven settings model for shared provider fields, not continue adding one hard-coded settings property per provider.
- **D-05:** The common provider fields to support in this phase are `enabled`, `transport`, `baseUrl`, and `model`.
- **D-06:** Provider-specific extras may be derived from provider metadata and setup requirements, but Phase 9 does not attempt a fully generic arbitrary-schema form system.
- **D-07:** A curated extension-specific mapping layer is acceptable if it is driven by registry metadata and keeps future provider additions incremental.

### Remote Provider Security Posture

- **D-08:** Remote-capable providers remain disabled by default unless the user explicitly enables them.
- **D-09:** Secret-bearing or gateway-dependent providers must be labeled as advanced or experimental, with explicit setup requirements and privacy implications shown in the UI.
- **D-10:** LLM-backed remote providers continue to recommend `http-api` or gateway transport as the default safe path.
- **D-11:** Browser-direct remote translation may remain available for compatible classic providers, but the UI must explicitly call out privacy exposure plus CORS or CSP fragility.

### Ordering and Policy Guardrails

- **D-12:** Native switching is not part of the user-sortable fallback provider list. It remains the always-preferred path outside provider ordering controls.
- **D-13:** Users may reorder fallback providers, but only among providers that are enabled and eligible for fallback execution.
- **D-14:** The default order remains local-first. Remote providers only outrank local ones if the user explicitly enables and reorders them.
- **D-15:** Routing and diagnostics surfaces must preserve explicit reasons when a provider is skipped due to policy, transport, setup, or safety constraints.

### the agent's Discretion

- Exact storage shape for per-provider settings, as long as it is registry-driven and compatible with current settings persistence.
- Exact UI composition for provider cards, badges, setup hints, and fallback ordering controls, as long as the split between `Providers` and `Translation & Fallback` remains clear.
- Exact wording for safety/privacy notices, as long as the non-default status and transport recommendation stay unmistakable.

</decisions>

<specifics>
## Specific Ideas

- Treat the `Providers` section as the place where users answer “Can this provider run, over what transport, and what setup is missing?”
- Treat the `Translation & Fallback` section as the place where users answer “If native switching fails, what order should fallback providers run in?”
- Use provider badges such as `Local`, `Remote`, `Experimental`, or `Gateway Recommended` when they help make the safety model legible at a glance.
- Favor explicit setup copy like “Page text may leave your device” and “Recommended: configure an http-api gateway” over vague warning language.

</specifics>

<canonical_refs>

## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Milestone and phase scope

- `.planning/PROJECT.md` — milestone goal, native-first constraint, and explicit non-goal around storing high-value API keys as the default extension path.
- `.planning/REQUIREMENTS.md` — `CFG-01` and `CFG-02` define the acceptance boundary for Phase 9.
- `.planning/ROADMAP.md` — Phase 9 goal, success criteria, and dependency boundary after Phases 7 and 8.
- `.planning/phases/06-provider-runtime-foundation/06-CONTEXT.md` — locked runtime and registry decisions that Phase 9 settings must consume.
- `.planning/phases/07-anylang-adapter-integration/07-CONTEXT.md` — locked transport, security, and priority posture for curated remote providers.
- `.planning/phases/08-dom-translation-engine-integration/08-CONTEXT.md` — confirms DOM engine ownership is already solved and out of scope for Phase 9.
- `apps/extension/AGENTS.md` — extension architecture, import, and verification constraints.

### Existing settings, summary, and provider metadata surfaces

- `apps/extension/src/lib/storage/settings.ts` — current settings model and persistence flow that still hard-codes provider-facing fields.
- `apps/extension/src/lib/shared/runtime-summary.ts` — runtime-facing settings and provider summary surface consumed by the dashboard.
- `apps/extension/src/lib/shared/app-settings-summary.ts` — current dashboard settings aggregation and action layer.
- `apps/extension/src/entrypoints/dashboard/settings-sections.ts` — existing section split that Phase 9 must refine rather than replace blindly.
- `apps/extension/src/lib/shared/provider-summary.ts` — current provider summary model and status/detail shaping for dashboard surfaces.
- `apps/extension/src/lib/translation/provider-status.ts` — provider context construction and managed status flow that Phase 9 configuration must feed.
- `apps/extension/src/lib/translation/router.ts` — route selection and skip-reason behavior that Phase 9 policy and ordering controls must preserve.

### Existing curated remote-provider metadata

- `apps/extension/src/lib/translation/providers/anylang/chatgpt.ts` — current gateway-recommended LLM provider metadata, setup requirements, and experimental posture.
- `apps/extension/src/lib/translation/providers/anylang/libretranslate.ts` — current classic remote-provider metadata, transport handling, and explicit enablement posture.
- `apps/extension/src/lib/translation/providers/base.ts` — registered provider metadata and transport/capability helpers that should remain the source of truth.

</canonical_refs>

<code_context>

## Existing Code Insights

### Reusable Assets

- `apps/extension/src/lib/shared/app-settings-summary.ts`: already aggregates settings, provider summaries, and dashboard-facing actions, making it the natural bridge for provider configuration UI.
- `apps/extension/src/lib/shared/runtime-summary.ts`: already exposes provider lists, provider order, and runtime state to the dashboard, so Phase 9 should evolve this instead of inventing a parallel settings API.
- `apps/extension/src/lib/shared/provider-summary.ts`: already turns provider status into user-facing names, details, and actions; Phase 9 can extend this into richer setup and policy messaging.
- `apps/extension/src/entrypoints/dashboard/settings-sections.ts`: already separates `Providers` from `Translation & Fallback`, which matches the desired UX split.

### Established Patterns

- The extension prefers central summaries and typed settings actions over direct component-to-storage coupling.
- Provider metadata already contains setup requirements, transport, and capability hints; Phase 9 should surface these instead of duplicating them in ad hoc UI constants.
- Settings persistence is still partly hard-coded around Ollama and WebLLM, so this phase must generalize carefully without breaking existing local-provider behavior.

### Integration Points

- Introduce registry-driven provider settings persistence on top of `apps/extension/src/lib/storage/settings.ts`.
- Feed provider-level setup state, transport, and warnings into dashboard summaries and section views.
- Keep fallback priority editing wired through the existing provider order flow while filtering out native switching from sortable fallback controls.
- Use provider metadata and route-policy outputs to explain disabled, blocked, or discouraged remote transports consistently.

</code_context>

<deferred>
## Deferred Ideas

- A fully arbitrary provider-schema form builder is out of scope for Phase 9; a curated metadata-driven model is enough.
- The hosted `http-api` gateway service itself belongs to a later milestone even though Phase 9 must recommend that path in the UI.
- Rich provider and DOM trace diagnostics belong to Phase 10.
- Adding more remote providers beyond the curated Phase 7 set is out of scope here.

</deferred>

---

_Phase: 09-provider-ux-security-and-policy_
_Context gathered: 2026-04-06_

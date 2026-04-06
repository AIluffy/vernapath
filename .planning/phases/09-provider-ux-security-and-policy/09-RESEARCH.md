# Phase 9: Provider UX, Security, and Policy - Research

**Researched:** 2026-04-06
**Domain:** turning the extension's provider configuration, setup messaging, and fallback ordering into a registry-driven UX layer that can expose remote-provider safety clearly without weakening `Native First`
**Confidence:** HIGH

<user_constraints>

## User Constraints (from CONTEXT.md)

### Locked Decisions

- Provider-specific configuration lives under the `Providers` section. This section owns provider enablement, transport, setup state, base URL, model, and risk/setup messaging.
- Routing-level behavior stays under `Translation & Fallback`. This section owns fallback priority, auto-fallback behavior, and quality or strategy controls.
- Provider details must not be scattered back across `General`, `Language`, or `Diagnostics`. Phase 9 should make the provider control model more centralized, not more fragmented.
- Phase 9 should use a registry-driven settings model for shared provider fields, not continue adding one hard-coded settings property per provider.
- The common provider fields to support in this phase are `enabled`, `transport`, `baseUrl`, and `model`.
- Provider-specific extras may be derived from provider metadata and setup requirements, but Phase 9 does not attempt a fully generic arbitrary-schema form system.
- A curated extension-specific mapping layer is acceptable if it is driven by registry metadata and keeps future provider additions incremental.
- Remote-capable providers remain disabled by default unless the user explicitly enables them.
- Secret-bearing or gateway-dependent providers must be labeled as advanced or experimental, with explicit setup requirements and privacy implications shown in the UI.
- LLM-backed remote providers continue to recommend `http-api` or gateway transport as the default safe path.
- Browser-direct remote translation may remain available for compatible classic providers, but the UI must explicitly call out privacy exposure plus CORS or CSP fragility.
- Native switching is not part of the user-sortable fallback provider list. It remains the always-preferred path outside provider ordering controls.
- Users may reorder fallback providers, but only among providers that are enabled and eligible for fallback execution.
- The default order remains local-first. Remote providers only outrank local ones if the user explicitly enables and reorders them.
- Routing and diagnostics surfaces must preserve explicit reasons when a provider is skipped due to policy, transport, setup, or safety constraints.

### the agent's Discretion

- Exact storage shape for per-provider settings, as long as it is registry-driven and compatible with current settings persistence.
- Exact UI composition for provider cards, badges, setup hints, and fallback ordering controls, as long as the split between `Providers` and `Translation & Fallback` remains clear.
- Exact wording for safety/privacy notices, as long as the non-default status and transport recommendation stay unmistakable.

### Deferred Ideas (OUT OF SCOPE)

- A fully arbitrary provider-schema form builder is out of scope for Phase 9; a curated metadata-driven model is enough.
- The hosted `http-api` gateway service itself belongs to a later milestone even though Phase 9 must recommend that path in the UI.
- Rich provider and DOM trace diagnostics belong to Phase 10.
- Adding more remote providers beyond the curated Phase 7 set is out of scope here.

</user_constraints>

<research_summary>

## Summary

Phase 9 should not invent a second provider abstraction. The shared runtime and curated provider metadata are already in place after Phases 6 through 8. The real gap is that the settings/dashboard layer still behaves as if the product only knows about `ollama`, `wasm-nmt`, `webllm`, and `mock`.

The cleanest shape is another two-plan cut:

- **Plan 09-01:** introduce a registry-driven provider settings model plus provider-scoped context helpers, then replace hard-coded provider arrays and the comma-separated fallback order input with structured dashboard controls.
- **Plan 09-02:** add explicit safety/setup messaging and policy guardrails so remote providers stay opt-in, transport recommendations are visible, and invalid provider ordering or transport choices are normalized before routing.

The current code makes the missing pieces obvious:

- `apps/extension/src/lib/storage/settings.ts` still hard-codes provider fields like `ollamaBaseUrl`, `preferredOllamaModel`, `webllmEnabled`, and `preferredWebllmModel`; there is no shared `providerSettings` structure yet.
- `apps/extension/src/entrypoints/dashboard/routes/SettingsPage.svelte` hard-codes `fallbackProviderOptions`, `visibleProviders(...)`, and a raw comma-separated `providerPriorityDraft`, which cannot scale to new providers or transport-specific controls.
- `apps/extension/src/lib/shared/provider-summary.ts` still uses a hard-coded `ProviderId` union and fixed summary creators, so curated remote providers never become first-class settings cards.
- `apps/extension/src/lib/translation/providers/anylang/chatgpt.ts` and `libretranslate.ts` already expose the metadata Phase 9 needs: `supportedTransports`, `recommendedTransport`, `setupRequirements`, `experimental`, and explicit-enable capabilities.

**Primary recommendation:** treat Phase 9 as a settings-and-summary generalization phase, not a provider-runtime rewrite. Keep the runtime contract intact, and focus on:

- **Plan 09-01:** provider settings persistence, provider-scoped context resolution, generalized provider summaries, and structured settings controls for enablement plus fallback order.
- **Plan 09-02:** badges, setup requirements, privacy copy, transport recommendations, and route/order sanitization that keeps local-first defaults and native-first policy intact.

</research_summary>

<standard_stack>

## Standard Stack

### Core

| Library / Module                                                      | Version / State | Purpose                                   | Why Standard                                                                 |
| --------------------------------------------------------------------- | --------------- | ----------------------------------------- | ---------------------------------------------------------------------------- |
| `apps/extension/src/lib/storage/settings.ts`                          | repo current    | Canonical settings persistence            | Must become registry-driven without breaking existing stored preferences     |
| `apps/extension/src/lib/shared/app-settings-summary.ts`               | repo current    | Dashboard-facing settings action layer    | Best place to bridge storage changes into dashboard-friendly actions         |
| `apps/extension/src/lib/shared/runtime-summary.ts`                    | repo current    | Runtime/dashboard summary payload builder | Already exposes provider lists, order, and runtime state                     |
| `apps/extension/src/lib/shared/provider-summary.ts`                   | repo current    | Provider-card shaping and status copy     | Natural place to generalize from fixed providers to metadata-driven surfaces |
| `apps/extension/src/entrypoints/dashboard/routes/SettingsPage.svelte` | repo current    | Main user-facing settings UI              | Owns the `Providers` and `Fallback` sections that Phase 9 must refine        |

### Supporting

| Module                                                          | Purpose                                        | When to Use                                                                           |
| --------------------------------------------------------------- | ---------------------------------------------- | ------------------------------------------------------------------------------------- |
| `apps/extension/src/lib/translation/provider-status.ts`         | Provider-scoped context and status resolution  | Add per-provider config merging and transport-aware status inputs                     |
| `apps/extension/src/lib/translation/router.ts`                  | Fallback route selection and skip-reason logic | Preserve native-first and explicit route explanations while order rules shift         |
| `apps/extension/src/lib/translation/providers/base.ts`          | Registered provider metadata access            | Source of truth for provider list, labels, transports, and capabilities               |
| `apps/extension/src/lib/translation/providers/anylang/*.ts`     | Curated remote-provider metadata               | Source of truth for setup requirements, transport recommendations, and remote posture |
| `apps/extension/src/entrypoints/dashboard/settings-sections.ts` | Existing section split                         | Keep `Providers` and `Translation & Fallback` distinct instead of re-mixing           |

</standard_stack>

<codebase_findings>

## Current Code Findings

### Settings persistence is still provider-specific

`apps/extension/src/lib/storage/settings.ts` currently stores:

- `ollamaBaseUrl`
- `preferredOllamaModel`
- `webllmEnabled`
- `preferredWebllmModel`
- `wasmNmtEnabled`
- `providerPriorityOrder`

There is no shared `providerSettings` map, so curated remote providers have no first-class place to store `enabled`, `transport`, `baseUrl`, or `model`.

### Settings UI is still hard-coded to a fixed provider set

`apps/extension/src/entrypoints/dashboard/routes/SettingsPage.svelte` currently:

- builds `fallbackProviderOptions` as a literal array
- filters cards through `visibleProviders(...)` with explicit provider-id checks
- stores fallback order in `providerPriorityDraft`
- saves order from a comma-separated text input using `parseProviderPriorityOrderInput(...)`

This is incompatible with a provider registry that can expose new curated providers dynamically.

### Provider summary shaping is also fixed

`apps/extension/src/lib/shared/provider-summary.ts` still:

- defines a hard-coded `ProviderId` union
- creates summaries through one function per known provider
- returns a static array from `createProviderSummaries(...)`

This prevents `chatgpt` and `libretranslate` from becoming first-class settings cards even though they are already registered providers.

### Remote-provider metadata is already rich enough for Phase 9

`apps/extension/src/lib/translation/providers/anylang/chatgpt.ts` and `libretranslate.ts` already provide:

- `supportedTransports`
- `recommendedTransport`
- `setupRequirements`
- capabilities for `defaultEnabled: false`, explicit enablement, experimental posture, and configured-base-url requirements

So the right move is to surface existing metadata, not to create duplicate UI-only configuration tables.

</codebase_findings>

<architecture_patterns>

## Recommended Patterns

### Pattern 1: Add a registry-driven provider-settings layer, not more top-level settings fields

Introduce a shared provider settings structure such as:

- `providerSettings[providerId].enabled`
- `providerSettings[providerId].transport`
- `providerSettings[providerId].baseUrl`
- `providerSettings[providerId].model`

Why this fits: it gives every curated provider the same configuration surface while preserving compatibility shims for legacy local-provider fields.

### Pattern 2: Generalize provider summaries before redesigning the UI

Make provider summaries metadata-driven first, then let `SettingsPage.svelte` render from that generalized summary shape.

Why this fits: if summary shaping stays hard-coded, the UI will keep leaking old assumptions even after storage is generalized.

### Pattern 3: Split common controls from provider-specific operational actions

Use common controls for:

- enable/disable
- transport
- base URL
- model

Keep provider-specific operational actions for cases like:

- Ollama connection/model refresh
- WebLLM initialize/warmup/retry
- WASM initialize/retry

Why this fits: users get a coherent dynamic provider settings model without losing the practical lifecycle controls that only apply to specific local runtimes.

### Pattern 4: Replace freeform priority text with a structured enabled-provider order control

The fallback order should come from a structured list sourced from enabled fallback providers, with simple move-up/move-down controls or equivalent deterministic ordering UI.

Why this fits: a raw comma-separated text box is fragile, unbounded, and cannot express “enabled only, native excluded” correctly.

### Pattern 5: Show safety posture from provider metadata, not ad hoc warning text

Surface badges and notices from provider capabilities plus setup requirements, for example:

- `Experimental`
- `Remote`
- `Gateway Recommended`
- `Page text may leave your device`
- `Browser-direct may fail due to CORS/CSP`

Why this fits: it keeps security guidance aligned with provider truth instead of duplicating or drifting from registry metadata.

### Anti-Patterns to Avoid

- Adding `chatgptBaseUrl`, `libreTranslateTransport`, and similar one-off settings fields directly to `ExtensionSettings`.
- Keeping `visibleProviders(...)` and `fallbackProviderOptions` hard-coded while claiming the settings UI is dynamic.
- Letting the user reorder native switching as if it were just another fallback provider.
- Treating browser-direct remote transport as an equally safe default when provider metadata already recommends `http-api`.

</architecture_patterns>

<dont_hand_roll>

## Don't Hand-Roll

| Problem                             | Don't Build                                            | Use Instead                                                                 | Why                                                    |
| ----------------------------------- | ------------------------------------------------------ | --------------------------------------------------------------------------- | ------------------------------------------------------ |
| Dynamic provider config persistence | One new settings field per provider                    | Shared provider settings map keyed by provider id                           | Scales cleanly as curated providers grow               |
| Provider eligibility warnings       | Hard-coded warning text tables in the UI               | Provider metadata + setup requirements + capabilities                       | Keeps wording aligned with registry truth              |
| Fallback ordering                   | Freeform comma-separated provider id text input        | Structured list of enabled fallback providers with deterministic reordering | Prevents invalid ids, native inclusion, and drift      |
| Remote-provider safety posture      | Implicit defaults or hidden assumptions                | Explicit badges, setup requirements, and recommended transport messaging    | Makes privacy and security visible before enablement   |
| Provider-summary expansion          | Another static union plus more `createFooSummary(...)` | Metadata-driven summary composition with narrow special cases               | Avoids repeating the same hard-coded expansion problem |

</dont_hand_roll>

<common_pitfalls>

## Common Pitfalls

### Pitfall 1: Storage/UI generalization without runtime context plumbing

If the settings layer stores per-provider `baseUrl`, `transport`, or `model` but `provider-status.ts` still builds one shared context, the UI will look dynamic while status and routing still use stale global values.

### Pitfall 2: Dynamic provider cards that still hide curated remote providers

If `ProviderSummary` remains hard-coded, `chatgpt` and `libretranslate` will stay invisible or partial in the dashboard even after storage generalization lands.

### Pitfall 3: Reordering disabled or non-fallback providers

If the order control keeps allowing disabled providers or native switching into the list, the UI will violate the locked Phase 9 policy model.

### Pitfall 4: Privacy copy that is too soft or too generic

Phase 9 needs explicit statements about remote text flow and transport recommendations. Vague “advanced settings” language will not satisfy `CFG-02`.

### Pitfall 5: Breaking existing local-provider workflows during migration

Ollama, WebLLM, and WASM NMT already have operational controls and stored values. Phase 9 must migrate toward registry-driven settings without regressing those flows.

</common_pitfalls>

## Validation Architecture

Phase 9 can keep using the existing extension verification commands:

- Quick verification: `vp run extension#check`
- Wave verification: `vp run extension#build`

Manual verification is required for:

- confirming the `Providers` section shows dynamic provider cards with enablement, transport, setup state, and setup guidance
- confirming `Translation & Fallback` uses a structured enabled-provider order control that excludes native switching
- confirming `ChatGPT` and `LibreTranslate` remain disabled by default and show explicit privacy/transport guidance before enablement
- confirming local providers still expose their existing lifecycle controls while remote providers show setup requirements instead of fake readiness

Sampling strategy:

- Run `vp run extension#check` after every task commit.
- Run `vp run extension#build` after every wave.
- Require Phase 9 execution to verify one remote-provider enablement flow and one provider-order update flow before closing the phase.

<sources>

## Sources

### Primary (HIGH confidence)

- Local code:
  - `apps/extension/src/lib/storage/settings.ts`
  - `apps/extension/src/lib/shared/runtime-summary.ts`
  - `apps/extension/src/lib/shared/app-settings-summary.ts`
  - `apps/extension/src/lib/shared/provider-summary.ts`
  - `apps/extension/src/entrypoints/dashboard/routes/SettingsPage.svelte`
  - `apps/extension/src/entrypoints/dashboard/settings-sections.ts`
  - `apps/extension/src/lib/translation/provider-status.ts`
  - `apps/extension/src/lib/translation/router.ts`
  - `apps/extension/src/lib/translation/providers/base.ts`
  - `apps/extension/src/lib/translation/providers/anylang/chatgpt.ts`
  - `apps/extension/src/lib/translation/providers/anylang/libretranslate.ts`
- Planning artifacts:
  - `.planning/PROJECT.md`
  - `.planning/REQUIREMENTS.md`
  - `.planning/ROADMAP.md`
  - `.planning/STATE.md`
  - `.planning/phases/09-provider-ux-security-and-policy/09-CONTEXT.md`
  - `.planning/phases/07-anylang-adapter-integration/07-CONTEXT.md`
  - `.planning/phases/08-dom-translation-engine-integration/08-CONTEXT.md`

### Secondary (HIGH confidence)

- Codebase maps:
  - `.planning/codebase/STRUCTURE.md`
  - `.planning/codebase/CONVENTIONS.md`

</sources>

---

_Research completed: 2026-04-06_
_Ready for planning: yes_

# Phase 4: Translation Routing Upgrade - Research

**Researched:** 2026-03-29
**Domain:** Guarded WebLLM translation routing and fallback tracing inside the existing MV3 extension
**Confidence:** HIGH

<user_constraints>

## User Constraints

No dedicated `04-CONTEXT.md` exists yet, so this research uses locked constraints carried forward from roadmap, requirements, completed Phase 1-3 work, and extension guardrails. Planning continues without discuss-phase context by default for this run.

### Locked Decisions

- Preserve `Native First`: native site switching still wins whenever it is available and succeeds.
- Preserve `Translation Fallback`: translation providers remain fallback infrastructure, not the primary product path.
- Keep WebLLM as an enhancement provider: it may translate only when readiness, mode, and task policy all agree.
- Reuse the Phase 2 offscreen-hosted WebLLM runtime and the Phase 3 task-oriented generation contract.
- Route traces must explain both positive selection and negative exclusion, especially for WebLLM downgrade cases.

### the agent's Discretion

- Exact shape of routing-policy metadata and attempt-trace fields.
- Whether translation-task policy lives in router context, provider status helpers, or shared translation types, as long as the contract is reusable.
- How much selection/downgrade detail gets surfaced in `TranslationResult` versus intermediate router-only structures.

### Deferred Ideas (OUT OF SCOPE)

- Any default-on product shift that would make WebLLM the main translation path
- Translation quality benchmarking dashboards or GPU diagnostics beyond what route selection needs
- Service worker persistence, multi-model policy, or chat-oriented translation UX

</user_constraints>

<research_summary>

## Summary

The current repo already has a decent routing skeleton: `translation/router.ts` computes provider priority, `provider-status.ts` maps managed provider state into translation availability, and `translation/pipeline.ts` records `selectionReason` plus `attemptedProviders`. What is still missing is a truthful WebLLM policy layer for translation. Right now WebLLM is effectively treated as "broadly capable when ready", and the translation path in `offscreen-handlers.ts` uses a generic prompt-based `generateWithWebLlmHost()` call rather than a translation-specific task contract.

That creates two Phase 4 gaps:

1. **Routing policy gap:** the router does not yet encode why WebLLM should be skipped in `lite` mode, when warmup/readiness is insufficient, or when task policy says browser LLM translation should stay out of the way.
2. **Execution gap:** once WebLLM is selected, the actual translation path still bypasses the stronger task-oriented contract introduced in Phase 3, and offscreen batch fallback errors are not yet shaped into a clean downgrade narrative.

The clean implementation path is to split the phase in two:

- **Plan 04-01:** add an explicit translation-task routing policy so WebLLM eligibility is conservative and traceable before execution starts.
- **Plan 04-02:** make the WebLLM translation path use a translation-specific task contract and make pipeline/offscreen failures downgrade with preserved route traces.

</research_summary>

<standard_stack>

## Standard Stack

### Core

| Library / Module                                         | Version / State | Purpose                                   | Why Standard                                                                 |
| -------------------------------------------------------- | --------------- | ----------------------------------------- | ---------------------------------------------------------------------------- |
| Existing translation router / pipeline modules           | repo current    | Provider choice, attempts, fallback trace | Already centralizes translation fallback policy and result shaping.          |
| Phase 2 offscreen host path                              | repo current    | Browser-side execution boundary           | Keeps WebLLM heavy work out of visible UI and preserves truthful host state. |
| Phase 3 task-oriented generation contract                | repo current    | Reusable task config for AI requests      | Already defines `generation.kind: "translation"` and bounded request knobs.  |
| `@mlc-ai/web-llm` request config via host-mapped helpers | docs 0.2.82     | Translation request execution             | Translation can stay non-chat and still benefit from deterministic settings. |

### Supporting

| Module                                                   | Purpose                                  | When to Use                                                                              |
| -------------------------------------------------------- | ---------------------------------------- | ---------------------------------------------------------------------------------------- |
| `apps/extension/src/lib/translation/router.ts`           | Policy entry point                       | Put mode-aware WebLLM eligibility and attempt reasons here.                              |
| `apps/extension/src/lib/translation/provider-status.ts`  | Managed provider readiness shaping       | Keep provider checks aligned with router policy and avoid hidden WebLLM warmup behavior. |
| `apps/extension/src/lib/translation/pipeline.ts`         | Batch execution and fast fallback        | Preserve route traces and downgrade reasons across execution failures here.              |
| `apps/extension/src/lib/messaging/offscreen-handlers.ts` | Offscreen translation execution boundary | Use translation-specific WebLLM task config instead of a generic prompt path here.       |
| `apps/extension/src/lib/translation/types.ts`            | Stable result and trace contract         | Add route metadata here if background/UI consumers need it.                              |
| `apps/extension/src/lib/ai/use-cases/translation.ts`     | AI-provider fallback abstraction         | Align provider fallback semantics with translation routing policy here if needed.        |

### Alternatives Considered

| Instead of                         | Could Use                                        | Tradeoff                                                                             |
| ---------------------------------- | ------------------------------------------------ | ------------------------------------------------------------------------------------ |
| Router-level WebLLM policy         | Let `translateWithAiUseCase()` decide everything | Easier short term, but hides why WebLLM was skipped or downgraded from route traces. |
| Translation-specific task contract | Keep generic prompt-only WebLLM translation      | Simpler, but wastes Phase 3 groundwork and makes tuning/fallback harder to reason.   |
| Explicit downgrade traces          | Only return final provider + one reason string   | Lower effort, but weaker debuggability and poorer product explainability.            |

</standard_stack>

<architecture_patterns>

## Architecture Patterns

### Pattern 1: Policy Before Execution

Decide whether WebLLM is allowed before any translation batch starts. Eligibility should consider:

- current startup mode (`lite` vs `enhanced`)
- provider readiness and truthfulness from Phase 2
- task policy for browser-side translation
- explicit user/provider priority settings

Why this fits: it keeps WebLLM from looking like a normal "ready means always fine" translation provider.

### Pattern 2: Route Trace as a First-Class Contract

Keep a machine-readable attempt list for every provider considered, not just the selected one. Attempt reasons should cover:

- disabled in settings
- blocked by current mode or task policy
- not ready / unsupported / error
- pair support failure
- selected
- downgraded after runtime failure

Why this fits: background/session state and later diagnostics can explain what happened without re-deriving policy.

### Pattern 3: Translation Task Config Reuses Phase 3 Contract

When WebLLM performs translation, route it through the existing shared generation contract with `kind: "translation"` and translation-oriented bounds. Do not reintroduce ad hoc prompt-only request assembly as the canonical path.

Why this fits: it keeps detection and translation on one shared AI contract while still avoiding chat abstractions.

### Anti-Patterns to Avoid

- Treating `ready` WebLLM status as sufficient authorization for translation in every startup mode
- Hiding downgrade logic inside generic AI facade fallback so route traces lose the real reason chain
- Letting offscreen translation batch use a separate WebLLM prompt path that ignores Phase 3 task config

</architecture_patterns>

<dont_hand_roll>

## Don't Hand-Roll

| Problem                         | Don't Build                                        | Use Instead                                                             | Why                                                |
| ------------------------------- | -------------------------------------------------- | ----------------------------------------------------------------------- | -------------------------------------------------- |
| WebLLM translation eligibility  | Hard-coded one-off `if (providerId === "webllm")`  | Shared router policy + provider-status-aware context                    | Keeps policy centralized and traceable.            |
| Downgrade explainability        | Free-form concatenated strings only                | Structured attempt traces plus a summary `selectionReason`              | Supports both UI text and deterministic debugging. |
| WebLLM translation request path | Generic prompt helper that bypasses task contracts | Translation-specific shared AI generation/task config through offscreen | Keeps inference/translation behavior consistent.   |

</dont_hand_roll>

<common_pitfalls>

## Common Pitfalls

### Pitfall 1: Auto-warmup as implicit permission

`provider-status.ts` currently can warm WebLLM automatically in enhanced mode. Phase 4 should not let that blur the distinction between "can initialize" and "should be selected for translation right now."

### Pitfall 2: Double fallback that loses the trace

There is already fallback in `translation/pipeline.ts`, and AI use cases can also fallback internally. If both remain opaque, the final result may lose which provider truly failed first and why.

### Pitfall 3: Broad pair support masking practical limits

`getPairSupport()` treats WebLLM as broadly capable by default. That is acceptable only if policy and route traces still conservatively gate real usage and clearly explain unsupported runtime scenarios.

</common_pitfalls>

## Validation Architecture

Phase 4 can use the existing extension verification commands:

- Quick verification: `vp run extension#check`
- Wave verification: `vp run extension#build`

Manual verification is still required for:

- mode-aware WebLLM routing in `lite` vs `enhanced`
- downgrade traces when primary translation fails
- confirmation that native switching and deterministic fallback still win when they should

Sampling strategy:

- Run `vp run extension#check` after every task commit.
- Run `vp run extension#build` after every plan wave.
- Require conversational UAT for routing selection, downgrade trace fidelity, and native-first preservation before closing the phase.

<sources>

## Sources

- WebLLM API Reference: [https://webllm.mlc.ai/docs/user/api_reference.html](https://webllm.mlc.ai/docs/user/api_reference.html)
- WebLLM Advanced Use Cases: [https://webllm.mlc.ai/docs/user/advanced_usage.html](https://webllm.mlc.ai/docs/user/advanced_usage.html)
- Local code:
  - `apps/extension/src/lib/translation/router.ts`
  - `apps/extension/src/lib/translation/provider-status.ts`
  - `apps/extension/src/lib/translation/pipeline.ts`
  - `apps/extension/src/lib/messaging/offscreen-handlers.ts`
  - `apps/extension/src/lib/ai/use-cases/translation.ts`
  - `apps/extension/src/lib/ai/runtime/webllm-runtime.ts`

</sources>

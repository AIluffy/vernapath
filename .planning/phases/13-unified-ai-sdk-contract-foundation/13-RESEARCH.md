# Phase 13: Unified AI SDK Contract Foundation - Research

**Researched:** 2026-04-10  
**Domain:** project-owned AI SDK contract foundation, translation contract boundary, and policy-preserving dispatch  
**Confidence:** HIGH

## Locked Decisions

Phase 13 is a foundation phase, not a provider rollout phase.

- Keep a two-layer design: a general LLM provider layer plus a separate translation contract layer.
- Let the general LLM provider layer own provider-level capabilities such as `generate`, `translate`, and provider status.
- Let the translation contract layer keep routing, policy gating, pair support, batching, traceability, and fallback-oriented behavior.
- Introduce one project-owned execution and dispatch entry point for AI SDK-backed work, but keep the concrete host underneath it swappable.
- Keep `webllm` on an offscreen-hosted path because browser lifecycle and heavy work are already modeled that way.
- Allow network-backed providers such as `ollama`, `gateway`, and `lmstudio` to execute through background or a central dispatcher instead of keeping bespoke call paths.
- Make `anylang` consume the project-owned translation contract later, not provider-specific LLM request paths.
- Preserve existing provider ids, labels, diagnostics names, and route-trace semantics during the contract shift.

## Summary

The current codebase already has most of the parts Phase 13 needs, but they are split across separate ownership layers.

- [apps/extension/src/lib/ai/types.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/lib/ai/types.ts) already defines a compact `AiProvider` contract with `generate`, `translate`, and status methods.
- [apps/extension/src/lib/ai/facade.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/lib/ai/facade.ts) already provides provider fallback selection, but it still dispatches directly through app-owned provider implementations.
- [apps/extension/src/lib/translation/providers/base.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/lib/translation/providers/base.ts) already wraps AI providers into translation providers, which is the strongest existing seam for the new contract layering.
- [apps/extension/src/lib/translation/provider-status.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/lib/translation/provider-status.ts) already centralizes enablement, lifecycle, and eager warmup behavior.
- [apps/extension/src/lib/translation/router.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/lib/translation/router.ts) already owns Native First routing, transport gating, and skip reasons.
- [apps/extension/src/lib/messaging/offscreen-handlers.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/lib/messaging/offscreen-handlers.ts) still special-cases WebLLM batch execution, which is the clearest sign that the execution boundary is not yet unified.
- [apps/extension/src/lib/storage/settings.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/lib/storage/settings.ts) already uses a registry-driven `providerSettings` map with backward-compatible aliases.
- [apps/extension/src/lib/debug/actions.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/lib/debug/actions.ts) still names debug actions by current provider ids, so preserving ids matters for diagnostics continuity.

The main planning conclusion is that Phase 13 should define the contract and dispatcher boundary first, then let later phases swap concrete provider implementations underneath it.

## Planning Implications

The phase should be planned around what must be frozen, not what must be newly exposed.

- The contract must support both single-text and batch translation so the page pipeline can keep its current fallback and restore behavior.
- The contract must preserve provider context such as `providerId`, `model`, `baseUrl`, and transport hints so route traces and cache identity remain truthful.
- The contract should not flatten translation behavior into a generic AI provider API. The page pipeline still needs translation semantics, not just `generateText` semantics.
- The dispatcher should be a project-owned seam, not a third-party provider registry that the rest of the app depends on directly.
- The existing `packages/translation-runtime/` package should stay the canonical translation contract for provider selection and routing, while the AI SDK layer stays responsible for provider execution details.
- The phase should keep compatibility with the current provider ids and labels even if the internal runtime shape changes aggressively.

The practical planning question is therefore: where does the new contract live, and what is allowed to depend on it?

## Architecture Choice

The safest shape is:

1. Keep the project-owned AI provider layer extension-local, behind app-owned modules under [apps/extension/src/lib/ai/](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/lib/ai/) rather than moving browser/runtime logic into a shared package too early.
2. Keep the translation contract layer separate, so routing and page fallback continue to own policy and explainability.
3. Add one dispatch entry point that hides whether a provider executes through offscreen, background, or a centralized host.
4. Keep AI SDK provider packages behind adapter modules, not as the source of truth for provider ids, settings, or diagnostics.

This matches the current codebase better than two common alternatives:

- Collapsing everything into the AI SDK provider registry would make routing, settings, and diagnostics depend on third-party provider abstractions.
- Collapsing everything into the translation runtime would hide LLM-specific generation details that the detector and future provider wrappers still need.

The contract should therefore be a project-owned surface that can call AI SDK-backed providers, not an AI SDK surface that happens to be wrapped by the project.

## Migration Seams

These are the seams that matter for planning the phase.

- [apps/extension/src/lib/ai/types.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/lib/ai/types.ts) is the right place to expand the general LLM-facing contract.
- [apps/extension/src/lib/ai/facade.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/lib/ai/facade.ts) is the natural entry point for a single dispatch API.
- [apps/extension/src/lib/ai/registry.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/lib/ai/registry.ts) can remain the registration boundary, but it should not become the app-wide architecture owner.
- [apps/extension/src/lib/translation/providers/base.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/lib/translation/providers/base.ts) should depend on the new contract instead of reaching into provider-specific LLM hooks.
- [apps/extension/src/lib/translation/provider-status.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/lib/translation/provider-status.ts) should keep lifecycle and enablement policy, but not own provider execution semantics.
- [apps/extension/src/lib/messaging/protocol.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/lib/messaging/protocol.ts), [apps/extension/src/lib/messaging/offscreen-handlers.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/lib/messaging/offscreen-handlers.ts), and [apps/extension/src/lib/messaging/background-handlers.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/lib/messaging/background-handlers.ts) will need a single execution entry point so the host choice stays hidden from callers.
- [apps/extension/src/lib/storage/settings.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/lib/storage/settings.ts) must keep the current compatibility aliases while new provider-specific settings land later.
- [apps/extension/src/lib/shared/provider-summary.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/lib/shared/provider-summary.ts) and [apps/extension/src/lib/shared/runtime-summary.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/lib/shared/runtime-summary.ts) are the diagnostics seams that will reveal whether the migration stayed truthful.

The existing `translation.batch` offscreen path is an especially important seam. It already shows that batch execution is host-sensitive and should not be hard-coded in the page pipeline forever.

## Package Implications

The extension currently depends on `@mlc-ai/web-llm` and `anylang`, but not on AI SDK packages yet. That means the phase needs an explicit package decision rather than assuming the dependencies already exist.

Likely package directions:

- Add `ai` as the core SDK dependency if the new contract starts using AI SDK model/provider abstractions directly.
- Add `@ai-sdk/openai-compatible` for LM Studio, because the official docs describe LM Studio through the OpenAI-compatible provider package.
- Add `ollama-ai-provider-v2` for the Ollama migration phase, because the official docs describe that community provider as the current AI SDK route for Ollama.
- Add `@browser-ai/web-llm` for the Browser AI WebLLM migration phase.
- Decide whether the gateway path uses the built-in `gateway` export from `ai` or stays entirely behind the core AI SDK API. The official docs show AI Gateway as part of the AI SDK provider family rather than a separate extension package.

The important packaging rule is not the exact provider package names. It is that provider-specific AI SDK dependencies should stay in the provider adapter layer, while the app-owned contract remains small and stable.

Official docs also make two constraints relevant here:

- AI SDK provider management is built around custom providers and a provider registry.
- OpenAI-compatible providers and browser WebLLM providers are distinct package families with different runtime assumptions.

That means Phase 13 should not try to hide provider diversity too early. It should normalize the app contract, not pretend all providers have the same runtime footprint.

## Risks

- Circular ownership is the biggest structural risk. If the new dispatcher depends on translation routing while routing depends on provider execution, the phase will create a hard-to-unwind loop.
- Transport policy can regress silently if remote providers become enabled by default or if `browser-direct`/`http-api` checks are moved out of the router.
- Cache identity can become wrong if the new contract does not preserve provider variant data such as transport, model, and base URL.
- Diagnostics can drift if the new dispatcher changes provider ids or status strings before the dashboard and route-trace surfaces are updated.
- WebLLM is still host-sensitive. If the new entry point removes the offscreen boundary too early, the phase will destabilize browser runtime lifecycle handling.
- AI SDK package updates can introduce version or spec mismatches. The docs currently distinguish stable provider packages from experimental tooling, so avoid taking a dependency on dev-only packages or beta-only behaviors for the foundation work.

## Validation Architecture

Phase 13 needs automated contract checks plus light runtime verification, but it does not need the full real-page closeout scope reserved for later phases.

Recommended automated baseline:

- `vp run extension#check`
- `vp run extension#test`
- `vp run extension#build`

What those checks should prove:

- The new contract types compile cleanly across AI, translation, messaging, and settings seams.
- Native First and remote opt-in policy still gate provider participation.
- Batch and single-text translation both flow through the same project-owned contract shape.
- The dispatcher can call the correct host without exposing host choice to the page pipeline.
- Existing route-trace, provider-summary, and debug-action ids remain stable enough for current diagnostics.

What should be manually spot-checked during planning or implementation:

- Native-capable pages still resolve to native-first behavior.
- Disabled or unconfigured remote-capable providers still show clear setup-required or blocked-by-policy reasons.
- Translation fallback still produces truthful route traces and restore behavior after the contract change.
- Provider summaries still explain readiness without collapsing provider-specific states into vague availability.

The validation strategy should stay contract-focused. Full provider migration verification belongs to the later phases.

## Recommended Phase Shape

Phase 13 should be planned as two steps:

1. Define the unified AI SDK-facing contract and dispatcher boundary, including request/response shapes for single-text and batch translation.
2. Rewire registry, settings, and policy entry points to consume the new contract without changing user-visible ids, route traces, or transport guardrails.

That split keeps the foundation phase narrow and makes the later provider migration phases safer.

## Sources

### Local code

- [apps/extension/src/lib/ai/types.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/lib/ai/types.ts)
- [apps/extension/src/lib/ai/facade.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/lib/ai/facade.ts)
- [apps/extension/src/lib/ai/registry.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/lib/ai/registry.ts)
- [apps/extension/src/lib/translation/providers/base.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/lib/translation/providers/base.ts)
- [apps/extension/src/lib/translation/provider-status.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/lib/translation/provider-status.ts)
- [apps/extension/src/lib/translation/router.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/lib/translation/router.ts)
- [apps/extension/src/lib/translation/pipeline.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/lib/translation/pipeline.ts)
- [apps/extension/src/lib/messaging/protocol.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/lib/messaging/protocol.ts)
- [apps/extension/src/lib/messaging/offscreen-handlers.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/lib/messaging/offscreen-handlers.ts)
- [apps/extension/src/lib/messaging/background-handlers.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/lib/messaging/background-handlers.ts)
- [apps/extension/src/lib/storage/settings.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/lib/storage/settings.ts)
- [apps/extension/src/lib/debug/actions.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/lib/debug/actions.ts)
- [apps/extension/src/lib/shared/provider-summary.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/lib/shared/provider-summary.ts)
- [apps/extension/src/lib/shared/runtime-summary.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/lib/shared/runtime-summary.ts)
- [apps/extension/src/lib/shared/release-checklist.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/lib/shared/release-checklist.ts)
- [apps/extension/src/lib/ai/use-cases/llm-detection.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/lib/ai/use-cases/llm-detection.ts)
- [apps/extension/src/lib/ai/use-cases/translation.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/lib/ai/use-cases/translation.ts)
- [apps/extension/package.json](/Users/zhangxueai/Projects/idea/translate/apps/extension/package.json)

### Official AI SDK docs

- [AI SDK: Provider & Model Management](https://ai-sdk.dev/docs/ai-sdk-core/provider-management)
- [AI SDK: AI Gateway provider](https://ai-sdk.dev/providers/ai-sdk-providers/ai-gateway)
- [AI SDK: OpenAI Compatible Providers](https://ai-sdk.dev/providers/openai-compatible-providers)
- [AI SDK: LM Studio provider](https://ai-sdk.dev/providers/openai-compatible-providers/lmstudio)
- [AI SDK: Browser AI provider family](https://ai-sdk.dev/providers/community-providers/browser-ai)
- [AI SDK: Ollama provider](https://ai-sdk.dev/providers/community-providers/ollama)

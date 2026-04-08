# Phase 6: Provider Runtime Foundation - Research

**Researched:** 2026-04-05
**Domain:** transport-aware translation provider runtime design and migration inside the existing browser extension architecture
**Confidence:** HIGH

<user_constraints>

## User Constraints (from CONTEXT.md)

### Locked Decisions

- Provider identity is registry-driven and string-based. Hard-coded union types must stop being the system of record for translation providers.
- Only registered providers are executable. Dynamic ids are allowed in data models, but runtime execution still requires curated registry metadata.
- Settings, routing, messaging, and summaries must consume provider metadata from the shared registry instead of maintaining separate provider option lists.
- Introduce a shared translation runtime package at `packages/translation-runtime/` so the provider contract can be reused by the extension runtime and a future Web API surface.
- Browser-specific orchestration remains in the extension app, but provider contracts, metadata, status models, and execution interfaces move behind the shared runtime boundary.
- Phase 6 defines transport-aware metadata now, with explicit support for `local-runtime`, `browser-direct`, and `http-api` as transport categories.
- Phase 6 does not implement a full Web API execution path. It only establishes the abstractions and policy hooks needed so later phases can add `http-api` providers without refactoring the contract again.
- Routing and diagnostics must be able to explain transport-based allow/deny decisions consistently, even when a transport is not yet implemented for execution.
- Existing `ollama`, `wasm-nmt`, and `webllm` providers are migrated through adapters over the new contract rather than rewritten from scratch.
- Provider-specific lifecycle and readiness behavior may remain inside each adapter, but the translation pipeline must call a unified provider contract instead of branching on provider names.
- Offscreen execution, status checks, and batch routing should be normalized behind the new provider contract so current behavior keeps working during the migration.

### the agent's Discretion

- Exact TypeScript naming for provider capability fields, setup requirement shapes, and registry helpers.
- Whether lightweight compatibility helpers remain temporarily in extension-local code during migration, as long as the shared runtime becomes the canonical source.
- Internal file/module split inside `packages/translation-runtime/`, as long as downstream phases can reuse the contract cleanly.

### Deferred Ideas (OUT OF SCOPE)

- Full `anylang` provider adapter set and scheduler-backed batching belong to Phase 7.
- Persistent `domtranslator` page engine belongs to Phase 8.
- User-facing provider configuration, privacy guidance, and secrets setup belong to Phase 9.
- Hosted or gateway-backed Web API execution belongs to a later phase built on top of the transport abstraction defined here.

</user_constraints>

<research_summary>

## Summary

The current extension already has the right seams for a runtime foundation pass: routing is centralized in `translation/router.ts`, provider status lives in `translation/provider-status.ts`, heavy execution can already be pushed through `offscreen-handlers.ts`, and diagnostics flow through shared summary builders. The real problem is that all of those seams still treat provider identity as a small fixed enum. That means the routing contract, settings normalization, message protocol, and dashboard options all drift together whenever a new provider appears.

The standard approach for this kind of expansion is not to make every consumer dynamic at once. It is to introduce one canonical provider registry and contract, then wrap existing providers behind adapters so the rest of the app can consume a stable metadata/status/capability model. That lets routing, settings, summaries, and offscreen execution move from `if providerId === ...` logic toward provider descriptors and executors, while keeping current `ollama`, `wasm-nmt`, and `webllm` behavior intact.

For this repo, the clean split is:

- **Plan 06-01:** establish `packages/translation-runtime/` with the provider contract, registry, transport/status/setup metadata, and compatibility helpers the extension can immediately consume.
- **Plan 06-02:** migrate current extension consumers and provider implementations to that runtime, replacing hard-coded provider unions in settings, protocol, routing, execution, and summaries.

**Primary recommendation:** build a small but explicit shared runtime package first, then migrate the extension to consume it through adapters instead of trying to retrofit dynamic providers directly into the existing extension-local unions.
</research_summary>

<standard_stack>

## Standard Stack

### Core

| Library / Module                                         | Version / State | Purpose                                  | Why Standard                                                                                         |
| -------------------------------------------------------- | --------------- | ---------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `packages/translation-runtime/`                          | new in Phase 6  | Canonical provider contract and registry | Shared package is the cleanest way to keep extension runtime and future API runtime aligned.         |
| `apps/extension/src/lib/translation/router.ts`           | repo current    | Provider selection entrypoint            | Already centralizes ranking and route attempts, so it should become the first registry consumer.     |
| `apps/extension/src/lib/translation/provider-status.ts`  | repo current    | Provider readiness/status gateway        | Already computes enablement and status; it can become an adapter-backed status facade.               |
| `apps/extension/src/lib/messaging/offscreen-handlers.ts` | repo current    | Heavy/background execution bridge        | Already owns provider batch execution and is the right place to normalize transport-aware execution. |

### Supporting

| Module                                                                | Purpose                                                   | When to Use                                                                                 |
| --------------------------------------------------------------------- | --------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| `apps/extension/src/lib/storage/settings.ts`                          | Provider preference and priority persistence              | Replace union-based normalization and option lists with registry-backed normalization here. |
| `apps/extension/src/lib/messaging/protocol.ts`                        | Offscreen task payloads                                   | Remove fixed provider assumptions from task payload types here.                             |
| `apps/extension/src/lib/shared/runtime-summary.ts`                    | Dashboard/runtime provider options and metadata consumers | Validate that registry metadata is expressive enough for UI and diagnostics.                |
| `apps/extension/src/lib/translation/pipeline.ts`                      | Fallback execution path                                   | Replace provider-name branching with runtime executor calls here.                           |
| `apps/extension/src/lib/ai/registry.ts` and existing provider modules | Existing provider internals                               | Reuse these via adapters instead of rewriting them.                                         |

### Alternatives Considered

| Instead of                 | Could Use                                    | Tradeoff                                                                                                       |
| -------------------------- | -------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| Shared runtime package     | Keep everything extension-local for Phase 6  | Faster short term, but guarantees another refactor when API or `anylang` adapters arrive.                      |
| Registry-driven string ids | Code-generated provider unions               | Safer locally, but still treats the union as the source of truth and complicates future expansion.             |
| Adapter migration          | Rewrite provider implementations immediately | Cleaner on paper, but too risky for a foundation phase whose success criterion is preserving current behavior. |

</standard_stack>

<architecture_patterns>

## Architecture Patterns

### Pattern 1: Registry as the source of truth

The runtime should expose one canonical provider registry where each provider descriptor defines:

- provider id and label
- provider kind and transport
- setup requirements
- status/capability accessors
- translation executor surface

Why this fits: the current spread of provider ids across `base.ts`, `settings.ts`, `protocol.ts`, and `runtime-summary.ts` is exactly the coupling Phase 6 is meant to remove.

### Pattern 2: Provider descriptors separate metadata from execution

Provider metadata should be readable without instantiating the provider, while execution/lifecycle stays behind adapter functions. In practice that means:

- static metadata for labels, transport, setup requirements
- dynamic status/capability calls for readiness and language pair support
- execution methods such as `translate` and optional `translateBatch`

Why this fits: routing and settings need cheap metadata access, while offscreen execution and provider lifecycle still need provider-specific behavior.

### Pattern 3: Transport policy is descriptive before it is fully executable

Phase 6 only needs transport categories and skip reasons to be first-class. It does not need full remote execution yet. The contract should still make room for:

- `local-runtime` for deterministic local providers
- `browser-direct` for browser-only runtimes like WebLLM
- `http-api` for future gateway or remote translators

Why this fits: Phase 7 can add `anylang` providers without reopening every status and routing type.

### Anti-Patterns to Avoid

- Replacing one hard-coded provider list with multiple derived hard-coded option arrays.
- Moving provider ids to strings without also centralizing metadata, setup requirements, and status semantics.
- Forcing `AiProvider` and translation provider contracts into one abstraction when their lifecycle and responsibilities are already different.
- Letting offscreen execution remain a `webllm | wasm-nmt | ai-provider` switch after introducing a shared runtime.

</architecture_patterns>

<dont_hand_roll>

## Don't Hand-Roll

| Problem                                    | Don't Build                                     | Use Instead                                                   | Why                                                     |
| ------------------------------------------ | ----------------------------------------------- | ------------------------------------------------------------- | ------------------------------------------------------- |
| Dynamic provider discovery inside app code | Ad hoc `if/else` provider lists in every module | Shared registry with lookup helpers                           | Prevents settings, router, protocol, and summary drift. |
| Transport support reasoning                | Consumer-specific skip logic                    | Shared transport policy/capability fields                     | Keeps diagnostics and routing decisions aligned.        |
| Provider migration                         | Fresh provider cores for current providers      | Adapters over existing `ollama`, `webllm`, `wasm-nmt` modules | Preserves current behavior and reduces regression risk. |

**Key insight:** the foundation phase should hand-roll as little provider behavior as possible. The real deliverable is a canonical contract and migration boundary, not new translation logic.
</dont_hand_roll>

<common_pitfalls>

## Common Pitfalls

### Pitfall 1: “Dynamic ids” without dynamic metadata

Changing provider ids from a union to `string` is not enough. If option lists, labels, setup hints, and status fields still live in separate files, the old coupling remains.

### Pitfall 2: Accidental breakage of current provider behavior

`webllm`, `ollama`, and `wasm-nmt` all have different readiness and execution paths today. If the new contract erases those distinctions instead of wrapping them, routing regressions show up immediately.

### Pitfall 3: Over-designing the future API path

Phase 6 should not try to implement remote-provider execution. The important thing is to establish transport metadata and policy hooks now, so later phases can add `http-api` providers without changing every consumer again.

### Pitfall 4: Summary and protocol drift during migration

The repo already exposes provider information through protocol payloads and runtime summaries. If those consumers are migrated late or partially, the extension ends up with mixed old/new provider semantics.

</common_pitfalls>

## Validation Architecture

Phase 6 can keep using the existing extension verification commands:

- Quick verification: `vp run extension#check`
- Wave verification: `vp run extension#build`

Manual verification is still required for:

- confirming current `ollama`, `wasm-nmt`, and `webllm` flows still appear in routing and diagnostics after the contract migration
- confirming transport metadata and skip reasons surface coherently in summaries and route traces
- confirming provider preference and priority settings still normalize correctly after registry-driven migration

Sampling strategy:

- Run `vp run extension#check` after every task commit.
- Run `vp run extension#build` after every wave.
- Require Phase 6 execution to inspect runtime summary/provider status output alongside check/build success before closing the phase.

<sources>

## Sources

### Primary (HIGH confidence)

- Local code:
  - `apps/extension/src/lib/translation/providers/base.ts`
  - `apps/extension/src/lib/translation/router.ts`
  - `apps/extension/src/lib/translation/provider-status.ts`
  - `apps/extension/src/lib/translation/pipeline.ts`
  - `apps/extension/src/lib/storage/settings.ts`
  - `apps/extension/src/lib/messaging/protocol.ts`
  - `apps/extension/src/lib/messaging/offscreen-handlers.ts`
  - `apps/extension/src/lib/shared/runtime-summary.ts`
  - `apps/extension/src/lib/ai/registry.ts`
- Planning artifacts:
  - `.planning/ROADMAP.md`
  - `.planning/REQUIREMENTS.md`
  - `.planning/phases/06-provider-runtime-foundation/06-CONTEXT.md`

### Secondary (MEDIUM confidence)

- Prior milestone plans and research:
  - `.planning/milestones/v1.0-phases/04-translation-routing-upgrade/04-RESEARCH.md`
  - `.planning/milestones/v1.0-phases/05-diagnostics-and-hardening/05-RESEARCH.md`

</sources>

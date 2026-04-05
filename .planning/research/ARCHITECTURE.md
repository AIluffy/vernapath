# Architecture Research

**Domain:** Architecture for `anylang` + `domtranslator` integration in a Native First extension
**Researched:** 2026-04-05
**Confidence:** HIGH

## Recommended Architecture

Use a layered design that separates product routing, provider execution, and DOM mutation:

1. **Language Orchestrator layer** stays responsible for `Native First` policy and decides whether the page uses native switching or translation fallback.
2. **Translation Runtime layer** owns provider registry, capability metadata, transport policy, batching, and selection.
3. **DOM Translation Engine layer** owns translating/restoring visible page content and reacting to dynamic DOM updates.
4. **Transport layer** executes provider calls through `local-runtime`, `browser-direct`, or `http-api`.

This preserves the current product boundary while letting `anylang` and `domtranslator` do the jobs they are good at.

## Why the Current Architecture Needs Refactoring

Current extension code already has good boundaries for orchestration and heavy runtime work, but provider expansion is blocked by hard-coded assumptions:

- `apps/extension/src/lib/translation/providers/base.ts` hard-codes `TranslationProviderId` to `AiProviderId | "wasm-nmt"`.
- `apps/extension/src/lib/storage/settings.ts` stores `preferredFallbackProvider` and `providerPriorityOrder` against that narrow ID set.
- `apps/extension/src/lib/messaging/protocol.ts` only knows special provider lifecycle tasks for `webllm` and `wasm-nmt`.
- `apps/extension/src/lib/shared/runtime-summary.ts` hard-codes fallback provider options in UI-facing data.
- `apps/extension/src/lib/translation/pipeline.ts` performs manual text-node collection and mutation rather than delegating to a dedicated DOM translation engine.

These are good reasons to refactor before adding many new providers.

## Proposed Runtime Layers

### 1. Provider Contract Layer

Add a project-owned contract in a shared runtime package or shared extension module, for example:

- `packages/translation-runtime/src/providers/types.ts`
- `packages/translation-runtime/src/providers/registry.ts`
- `packages/translation-runtime/src/providers/status.ts`

Responsibilities:

- provider identity and display metadata
- capability/status checks
- supported direction / auto-detect metadata
- transport mode and credential requirements
- `translateBatch` as the primary execution API

### 2. Provider Adapter Layer

Mount provider implementations behind adapters:

- Existing adapters:
  - `ollama`
  - `webllm`
  - `wasm-nmt`
- New adapters:
  - `anylang-google-free`
  - `anylang-libretranslate`
  - `anylang-chatgpt`
  - `anylang-gemini`

Each adapter wraps vendor primitives but publishes project-owned status and diagnostics.

### 3. DOM Translation Engine Layer

Replace the manual node mutation path with a boundary such as:

- `apps/extension/src/lib/translation/dom/engine.ts`
- `apps/extension/src/lib/translation/dom/domtranslator-engine.ts`
- `apps/extension/src/lib/translation/dom/filter.ts`

Responsibilities:

- translate a page region
- restore original text
- track translated nodes
- handle dynamic DOM updates
- ignore extension-owned UI and blocked selectors

`domtranslator` should live here, not in provider or router code.

### 4. Transport Layer

Add explicit execution modes:

- `local-runtime`
- `browser-direct`
- `http-api`

Suggested locations:

- `packages/translation-runtime/src/transport/types.ts`
- `packages/translation-runtime/src/transport/direct-fetch.ts`
- `packages/translation-runtime/src/transport/http-api.ts`

This is where `anylang` custom `fetcher` support becomes valuable.

## Data Flow

```text
User selects target language
-> language orchestrator checks native path first
-> if native switch unavailable or failed
-> translation router selects provider + transport
-> DOM translation engine starts page translation mode
-> DOM engine forwards text batches to translation runtime
-> runtime batches requests and dispatches through provider adapter
-> provider adapter executes via local-runtime / browser-direct / http-api
-> translated text returns to DOM engine
-> DOM engine applies/updates/restores page nodes
-> diagnostics record provider, transport, cache, and fallback reason
```

## Integration Points With Existing Code

### Keep

- `apps/extension/src/lib/language/orchestrator.ts`
- `apps/extension/src/lib/messaging/tab-language-runtime.ts`
- `apps/extension/src/lib/messaging/background-handlers.ts`
- `apps/extension/src/lib/browser/offscreen.ts`
- existing diagnostics surfaces under `apps/extension/src/lib/shared/`

### Refactor

- `apps/extension/src/lib/translation/providers/base.ts`
- `apps/extension/src/lib/translation/provider-status.ts`
- `apps/extension/src/lib/translation/router.ts`
- `apps/extension/src/lib/translation/pipeline.ts`
- `apps/extension/src/lib/storage/settings.ts`
- `apps/extension/src/lib/messaging/protocol.ts`

### Add

- shared provider contract and transport modules
- `anylang` adapters
- `domtranslator` engine wrapper
- provider config models for remote services

## Build Order

### Phase 6

Refactor types, registry, settings, and summaries so the runtime stops assuming a fixed provider set.

### Phase 7

Add `anylang` adapter base plus initial providers and transport-aware execution.

### Phase 8

Integrate `domtranslator` behind a project-owned DOM translation engine boundary and retire the manual mutation-first path.

### Phase 9

Expose dynamic provider configuration and remote-provider policy in dashboard/settings.

### Phase 10

Expand diagnostics, traces, and verification coverage across provider + transport + DOM-engine behavior.

## Recommended Boundaries

### What `anylang` should own

- translator implementation details
- request batching primitives
- cache decorator primitives
- custom fetcher hook

### What the project should own

- provider IDs and labels exposed to users
- routing policy and `Native First`
- settings schema
- diagnostics and runtime summaries
- secret and privacy policy

### What `domtranslator` should own

- node-level translation and restore mechanics
- dynamic DOM tracking
- lazy translation scheduling

### What the project should own around `domtranslator`

- when fallback mode starts and stops
- which provider is selected
- how translated state maps to tab session/runtime summaries
- which nodes or selectors must never be translated

## Sources

- [AnyLang npm package](https://www.npmjs.com/package/anylang)
- [translate-tools/domtranslator](https://github.com/translate-tools/domtranslator)
- Local codebase:
  - `apps/extension/src/lib/translation/pipeline.ts`
  - `apps/extension/src/lib/translation/router.ts`
  - `apps/extension/src/lib/translation/providers/base.ts`
  - `apps/extension/src/lib/storage/settings.ts`
  - `apps/extension/src/lib/messaging/protocol.ts`
  - `apps/extension/src/lib/shared/runtime-summary.ts`

---

_Architecture research for: `anylang` + `domtranslator` integration_
_Researched: 2026-04-05_

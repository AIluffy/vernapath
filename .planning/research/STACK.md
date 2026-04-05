# Stack Research

**Domain:** Provider expansion for a Native First browser extension
**Researched:** 2026-04-05
**Confidence:** HIGH

## Recommended Stack

### Core Technologies

| Technology                                               | Version            | Purpose                                                                   | Why Recommended                                                                                                                                                                         |
| -------------------------------------------------------- | ------------------ | ------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `anylang`                                                | `3.3.3`            | Translator primitives, scheduler, cache decorator, custom fetcher support | Lets the project add more translation services and LLM-backed translators behind one adapter layer instead of hand-writing every provider.                                              |
| `domtranslator`                                          | `1.3.1`            | Persistent DOM translation engine                                         | Provides `NodesTranslator`, `DOMTranslator`, `PersistentDOMTranslator`, filtering, lazy scheduling, and restore semantics that are stronger than the current manual node-mutation path. |
| Existing `WXT + MV3 + Svelte + TypeScript` stack         | current repo stack | Extension runtime, UI, settings, diagnostics                              | The current extension architecture already has background, content, and offscreen boundaries that can host new provider work without rewriting the product.                             |
| Existing local runtimes (`ollama`, `webllm`, `wasm-nmt`) | current repo stack | Local and browser-side fallback execution                                 | These providers are already user-visible and should be migrated into the new runtime rather than replaced.                                                                              |

### Supporting Libraries and Primitives

| Library / Primitive                     | Purpose                                                                                                                   | When to Use                                                                                                       |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `anylang/translators`                   | Translator implementations including Google/Bing/Yandex/DeepL-style services and LLM translators such as ChatGPT / Gemini | Use inside provider adapters, not directly from content scripts or UI.                                            |
| `anylang/scheduling/Scheduler`          | Batches many translate calls into fewer provider requests                                                                 | Use between DOM translation and remote providers to avoid per-node request storms.                                |
| `anylang/scheduling/SchedulerWithCache` | Decorates scheduler with cache integration                                                                                | Use when provider calls are expensive or rate-limited.                                                            |
| `anylang` custom `fetcher`              | Transport abstraction and proxy/gateway hook                                                                              | Use to route unsupported browser-direct providers through background fetch, custom gateway, or future `apps/api`. |
| `PersistentDOMTranslator`               | Persistent DOM translation using `MutationObserver`                                                                       | Use when the page is in fallback translation mode and must keep up with dynamic DOM.                              |
| `IntersectionScheduler`                 | Lazy DOM translation by viewport intersection                                                                             | Use for long pages or expensive remote translators where translating everything eagerly would be wasteful.        |
| `createNodesFilter`                     | Filter nodes and attributes for translation                                                                               | Use to preserve ignored nodes such as `script`, `style`, extension-owned UI, and other non-content selectors.     |

### Recommended Execution Modes

| Mode             | Best For                                                                                                  | Notes                                                     |
| ---------------- | --------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| `local-runtime`  | `ollama`, `wasm-nmt`, `webllm`                                                                            | Keeps current local-first strengths and privacy defaults. |
| `browser-direct` | Free or low-friction providers that can work from extension fetch with explicit host permissions          | Must still respect CORS/CSP and per-provider policy.      |
| `http-api`       | ChatGPT / Gemini / DeepL-style providers, or any provider that should not expose secrets in the extension | Best long-term option for secure remote provider support. |

## Installation

```bash
vp add -F extension anylang domtranslator
vp run extension#check
vp run extension#build
```

For a future Web API transport, keep room for a new application such as `apps/api/` rather than forcing server concerns into `apps/website/`.

## Alternatives Considered

| Recommended                                                  | Alternative                                                                                           | When to Use Alternative                                                                  |
| ------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `anylang` adapter layer                                      | Keep adding one-off provider implementations in `apps/extension/src/lib/ai/providers`                 | Only if the project intentionally limits itself to 1-2 providers forever.                |
| `domtranslator` for persistent DOM work                      | Keep manual `TreeWalker` + `textContent` mutation in `apps/extension/src/lib/translation/pipeline.ts` | Only if fallback translation remains tiny and static; current goals already exceed that. |
| Explicit `local / browser-direct / http-api` transport modes | Ad hoc `fetch` logic inside each provider                                                             | Avoided because it duplicates secret policy, CORS policy, and diagnostics logic.         |

## What NOT to Use

| Avoid                                                               | Why                                                                                            | Use Instead                                                                   |
| ------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| Directly exposing OpenAI/Gemini keys as the default extension setup | Browser extensions are a weak trust boundary for high-value credentials                        | Prefer `http-api` transport or explicit BYO-key advanced setup with warnings. |
| Treating `anylang` as the new product runtime                       | `anylang` is a primitives library, not the source of product routing, observability, or policy | Wrap it in project-owned provider adapters and transport policy.              |
| Letting `domtranslator` decide provider selection or app state      | It solves DOM translation, not product routing or provider governance                          | Put it behind a project-owned translation engine boundary.                    |
| Enabling every remote provider at once                              | Quality, rate limits, CORS, and policy verification multiply quickly                           | Start with a curated initial set of representative providers.                 |

## Integration Patterns

### `anylang` as provider adapter layer

- Create project-owned adapters that implement the shared translation provider contract.
- Bind one `anylang` translator instance plus scheduler/cache policy per provider.
- Surface capability metadata from the adapter:
  - provider ID
  - display label
  - transport mode
  - whether API key is required
  - whether `auto` source is supported
  - supported directions if known

### `domtranslator` as content translation engine

- Use `PersistentDOMTranslator` only after the router has already selected fallback mode.
- Translate through a callback that delegates to the project translation runtime, not directly to vendor code.
- Provide a custom node filter to preserve:
  - extension UI roots
  - `script`, `style`, `noscript`, `code`, `textarea`
  - selectors already excluded by the current pipeline

### Transport-aware execution

- `local-runtime`: run local and browser-side providers in background/offscreen.
- `browser-direct`: allow only providers whose request path is acceptable in an extension.
- `http-api`: reserved for providers that need better secret handling or gateway behavior.

## Version Compatibility

| Package               | Compatible With                          | Notes                                                                                                                           |
| --------------------- | ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `anylang@3.3.3`       | current monorepo TypeScript stack        | Package metadata shows active maintenance and built-in translator/scheduler/fetcher primitives.                                 |
| `domtranslator@1.3.1` | content-script DOM translation use cases | Repository documentation shows `PersistentDOMTranslator`, `DOMTranslator`, `NodesTranslator`, and viewport scheduling patterns. |

## Sources

- `vp info anylang` on 2026-04-05 — verified package version `3.3.3`, description, repository, dependency footprint
- `vp info domtranslator` on 2026-04-05 — verified package version `1.3.1`, description, repository
- [AnyLang npm package](https://www.npmjs.com/package/anylang) — verified translator list, custom fetcher, scheduler, cache decorator, and LLM translator examples
- [translate-tools/domtranslator](https://github.com/translate-tools/domtranslator) — verified `PersistentDOMTranslator`, `DOMTranslator`, `NodesTranslator`, `IntersectionScheduler`, and filter usage
- Local codebase: `apps/extension/src/lib/translation/pipeline.ts`, `apps/extension/src/lib/translation/router.ts`, `apps/extension/src/lib/storage/settings.ts`, `apps/extension/src/lib/messaging/protocol.ts`

---

_Stack research for: provider expansion and DOM translation integration_
_Researched: 2026-04-05_

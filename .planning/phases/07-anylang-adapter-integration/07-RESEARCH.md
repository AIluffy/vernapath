# Phase 7: AnyLang Adapter Integration - Research

**Researched:** 2026-04-05
**Domain:** curated `anylang` adapter integration, transport-aware routing, and scheduler-backed batch execution inside the existing browser extension runtime
**Confidence:** HIGH

<user_constraints>

## User Constraints (from CONTEXT.md)

### Locked Decisions

- Phase 7 uses a curated rollout rather than broad provider coverage. The goal is to validate the adapter model, not to expose every `anylang` translator in one phase.
- The initial provider set must include exactly two representative `anylang` adapter shapes: one classic translator and one LLM-backed translator.
- The initial classic translator should be a `LibreTranslate`-style adapter. The initial LLM-backed translator should be one `ChatGPT`- or `Gemini`-style adapter, not both at once.
- LLM-backed `anylang` providers are allowed in Phase 7 only as advanced or experimental fallback providers, not as the default recommended path.
- Secret-bearing remote providers must be modeled as `http-api`-recommended transports even if a browser-direct path is technically possible.
- Browser-direct execution for credentialed LLM providers may exist only as an explicit opt-in path; routing and diagnostics must make the risk and non-default status obvious.
- `anylang` owns translator implementation details, batching primitives, cache decorators, and custom fetcher integration for its adapters.
- Phase 7 should route `anylang` providers through scheduler-backed `translateBatch` execution instead of per-text translation loops.
- Existing non-`anylang` providers (`ollama`, `wasm-nmt`, `webllm`) keep their current batch behavior for now. Phase 7 must not rewrite every provider execution path just to adopt `anylang`.
- Offscreen execution remains the heavy-work bridge, but provider-specific batching policy belongs inside the provider adapter/executor boundary rather than inside the page pipeline.
- New `anylang` providers must not weaken `Native First`; they stay fallback-only and do not participate when native switching succeeds.
- Newly added `anylang` providers default below the current local-first providers in priority order unless the user explicitly changes the order later.
- Routing must be able to explain when an `anylang` provider was skipped because transport, policy, credentials, or browser constraints made it unsuitable.

### the agent's Discretion

- Which single LLM-backed translator is the best first representative for Phase 7, as long as it fits the security posture above.
- Exact adapter/module split between shared runtime code and extension-local execution glue.
- Exact scheduler/cache wrapper composition for `anylang` adapters, as long as batch execution stops degrading into one request per node.

### Deferred Ideas (OUT OF SCOPE)

- Broad provider coverage across the full `anylang` catalog belongs to a later phase or backlog item after the curated rollout is validated.
- Full user-facing provider setup, ordering UI, transport selection, and privacy guidance belong to Phase 9.
- Persistent DOM translation, restore semantics, and mutation/lazy scheduling via `domtranslator` belong to Phase 8.
- A production-grade hosted `http-api` gateway belongs to a later milestone after the transport boundary is proven.

</user_constraints>

<research_summary>

## Summary

Phase 6 created the right insertion point for `anylang`: the extension now has a registry-backed translation runtime, unified `translate` / `translateBatch` contracts, and an offscreen bridge that already owns heavy execution. What it does not have yet is a provider toolkit for remote translators, a transport policy richer than the current `webllm` special-case, or a batch path that lets scheduler-backed providers own their own request coalescing.

The cleanest Phase 7 shape is to keep `anylang` integration extension-local for now. The shared `packages/translation-runtime/` package should remain generic and only absorb the minimum new metadata needed for transport-aware provider decisions, while the real translator factories, fetcher bridge, and scheduler/cache composition live under `apps/extension/src/lib/translation/providers/anylang/`. That keeps the shared runtime reusable and avoids prematurely freezing extension-specific remote-transport logic into the package.

For the curated rollout, the most representative pair is:

- **Classic translator:** `LibreTranslate`-style adapter
- **LLM-backed translator:** `ChatGPT`-style adapter

This pairing exercises both major shapes the milestone cares about: a conventional translator that can plausibly run `browser-direct` when host/CORS rules permit, and a secret-bearing LLM translator that should be modeled as `http-api`-recommended and disabled by default until later provider UX exists.

**Primary recommendation:** split the work into two plans:

- **Plan 07-01:** add the `anylang` dependency, adapter toolkit, fetcher bridge, and transport-policy hooks the router/status layer needs.
- **Plan 07-02:** register curated `LibreTranslate` + `ChatGPT` adapters, wire scheduler-backed batch execution through offscreen, and make cache/batch identity explicit enough to avoid semantically wrong reuse.

</research_summary>

<standard_stack>

## Standard Stack

### Core

| Library / Module                                         | Version / State | Purpose                                         | Why Standard                                                                                                    |
| -------------------------------------------------------- | --------------- | ----------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `anylang`                                                | `3.3.3`         | Translator, scheduler, cache, and fetcher layer | Already researched for this milestone and directly matches the need for curated provider adapters.              |
| `apps/extension/src/lib/translation/providers/anylang/`  | new in Phase 7  | Extension-local adapter toolkit                 | Best place for translator factories, scheduler/cache wiring, and transport bridging without polluting the core. |
| `apps/extension/src/lib/messaging/offscreen-handlers.ts` | repo current    | Batch execution bridge                          | Already owns `translation.batch` and is the natural place to execute scheduler-backed remote work.              |
| `apps/extension/src/lib/translation/router.ts`           | repo current    | Route and skip-reason engine                    | Must become transport-aware beyond the current `webllm`-only policy checks.                                     |
| `packages/translation-runtime/src/types.ts`              | repo current    | Canonical provider contract                     | Shared place for any new transport metadata that all adapters and consumers should understand.                  |

### Supporting

| Module                                                             | Purpose                                           | When to Use                                                                                                |
| ------------------------------------------------------------------ | ------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `apps/extension/src/lib/translation/providers/base.ts`             | Registry bridge and registered-provider execution | Register curated adapters here and keep `translateBatch` generic across old and new providers.             |
| `apps/extension/src/lib/translation/provider-status.ts`            | Enablement and provider context                   | Add default-disabled behavior for experimental remote providers and reuse generic provider context.        |
| `apps/extension/src/lib/translation/pipeline.ts`                   | Page fallback orchestration                       | Let pipeline prefer provider batch execution without reintroducing provider-name heuristics.               |
| `apps/extension/src/lib/translation/cache.ts`                      | Existing translation cache                        | Extend identity or namespacing when batch providers differ by transport/model/base URL.                    |
| `apps/extension/src/lib/messaging/protocol.ts`                     | Offscreen task payloads                           | Keep `translation.batch` generic while carrying enough provider context for scheduler-backed adapters.     |
| `apps/extension/src/lib/storage/settings.ts`                       | Current provider ordering defaults                | Ensure new providers stay low-priority without needing full provider-management UI in this phase.          |
| `.planning/research/STACK.md` and `.planning/research/PITFALLS.md` | Prior milestone research                          | Reuse package/version/fetcher/scheduler findings instead of re-researching the generic stack from scratch. |

### Alternatives Considered

| Instead of                                              | Could Use                                                         | Tradeoff                                                                                                             |
| ------------------------------------------------------- | ----------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| Extension-local `anylang` toolkit                       | Move translator factories into `packages/translation-runtime/`    | More reusable on paper, but bakes extension-specific fetch/transport rules into the shared package too early.        |
| `LibreTranslate` + `ChatGPT` curated pair               | `LibreTranslate` + `Gemini` or two classic translators            | Viable, but `ChatGPT` better matches the user’s explicit “more LLM services like ChatGPT” request.                   |
| Scheduler-backed `translateBatch` in provider adapters  | Keep batch heuristics in `translation/pipeline.ts`                | Repeats the current problem where orchestration code owns provider-specific execution policy.                        |
| Remote providers disabled by metadata/policy by default | Treat every registered provider as enabled until Phase 9 UI lands | Unsafe default and contradicts milestone constraints around remote text egress and secret-bearing provider behavior. |

</standard_stack>

<architecture_patterns>

## Architecture Patterns

### Pattern 1: Project-owned adapter wrapper over `anylang`

`anylang` should not become the new app runtime. Each curated provider should be a project-owned adapter that implements the shared `TranslationProvider` contract and wraps:

- translator factory
- setup requirements
- transport metadata
- optional scheduler-backed `translateBatch`

Why this fits: it preserves project-owned provider IDs, labels, diagnostics, and security policy.

### Pattern 2: Transport policy is first-class routing input

The router currently only has a real policy branch for `webllm`. Phase 7 needs the same idea generalized so route attempts can say:

- blocked because `http-api` is required but no gateway/base URL is configured
- blocked because browser-direct is not permitted for the current request
- blocked because the provider is experimental or credentialed and disabled by default

Why this fits: `TRN-02` is about explicit transport-aware skip reasons, not just a different enum label in status output.

### Pattern 3: Batch ownership belongs to adapter execution

The page pipeline should discover that a provider can batch; it should not own the batching algorithm. The concrete coalescing logic should live in the `anylang` adapter/executor layer via scheduler-backed `translateBatch`.

Why this fits: it lets remote adapters evolve without sprinkling more provider-name conditionals through content-side orchestration.

### Pattern 4: Cache identity must distinguish provider variants

The current cache keys only include `providerId`. That is insufficient once one provider family can vary by:

- transport (`browser-direct` vs `http-api`)
- endpoint/base URL
- model
- prompt style for LLM-backed translators

Why this fits: otherwise cache reuse can return the wrong translation variant even if the provider id string matches.

### Anti-Patterns to Avoid

- Registering `anylang` providers directly in the UI or settings model before transport and default-disabled policy exist.
- Treating browser fetch success in one environment as proof that a provider is safely `browser-direct` in MV3.
- Implementing LLM-backed providers as fully enabled defaults just because the translator factory exists.
- Keeping `translation.batch` generic in name but hard-coding new provider IDs again in offscreen execution.

</architecture_patterns>

<dont_hand_roll>

## Don't Hand-Roll

| Problem                                     | Don't Build                                                       | Use Instead                                                                             | Why                                                                    |
| ------------------------------------------- | ----------------------------------------------------------------- | --------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| Provider-specific fetch logic               | Ad hoc `fetch` branches in each adapter                           | One `anylang` fetcher bridge with explicit transport strategies                         | Keeps remote transport policy centralized and diagnosable.             |
| Per-node remote translation                 | Calling `translate` for every DOM text node                       | Scheduler-backed `translateBatch` in the adapter layer                                  | Prevents request storms and aligns with milestone batching goals.      |
| Implicit remote provider enablement         | “Registered means enabled” for `browser-direct` / `http-api`      | Metadata-driven default-disabled behavior for experimental or credentialed remote paths | Preserves native-first and local-first product behavior.               |
| Cache reuse keyed only by provider id       | Existing `providerId`-only cache identity for new remote adapters | Cache namespace or variant key that includes transport and provider variant dimensions  | Avoids semantically wrong translation reuse.                           |
| Router learning transport via string checks | New `if providerId === "chatgpt"` or `if providerId.startsWith()` | Shared transport metadata plus explicit skip-reason codes                               | Prevents the new provider layer from collapsing back into fixed enums. |

**Key insight:** the milestone does not need “many providers.” It needs one adapter toolkit that makes future providers cheap and safe to add.
</dont_hand_roll>

<common_pitfalls>

## Common Pitfalls

### Pitfall 1: Adapter base without transport policy is only half an integration

You can create an `anylang` translator wrapper quickly, but without route-level transport and setup gating the provider will look available until runtime failure.

### Pitfall 2: Scheduler added in the wrong layer

If batching lives in `translation/pipeline.ts`, Phase 7 just trades one provider-name switchboard for another. The scheduler needs to live behind `translateBatch`.

### Pitfall 3: Remote providers quietly becoming enabled by default

Current `getTranslationProviderEnabled()` defaults most providers to `true`. If Phase 7 reuses that behavior unchanged, newly registered remote providers will participate before the product has provider UX or privacy warnings.

### Pitfall 4: Cache identity staying too coarse

Once remote adapters differ by endpoint, transport, or model, `providerId` alone is no longer a safe cache key.

### Pitfall 5: Choosing an LLM provider that forces Phase 9 work into Phase 7

The first LLM-backed adapter should prove the runtime shape, not drag in full credential-management UI. Reuse existing generic context fields (`baseUrl`, `model`) and setup requirements for now, then let Phase 9 expose proper configuration.

</common_pitfalls>

## Validation Architecture

Phase 7 can keep using the existing extension verification commands:

- Quick verification: `vp run extension#check`
- Wave verification: `vp run extension#build`

Manual verification is still required for:

- confirming the curated classic and LLM-backed providers register into the runtime without taking priority over existing local providers
- confirming route attempts can distinguish disabled, setup-required, and transport-blocked remote providers
- confirming batch execution for `anylang` providers goes through `translation.batch` / offscreen instead of one provider call per text node
- confirming cache identity or batch cache namespace distinguishes provider variants that differ by transport, endpoint, or model

Sampling strategy:

- Run `vp run extension#check` after every task commit.
- Run `vp run extension#build` after every wave.
- Require Phase 7 execution to inspect route traces or debug output for at least one blocked transport path and one scheduler-backed batch path before closing the phase.

<sources>

## Sources

### Primary (HIGH confidence)

- Local code:
  - `packages/translation-runtime/src/types.ts`
  - `packages/translation-runtime/src/index.ts`
  - `apps/extension/src/lib/translation/providers/base.ts`
  - `apps/extension/src/lib/translation/provider-status.ts`
  - `apps/extension/src/lib/translation/router.ts`
  - `apps/extension/src/lib/translation/pipeline.ts`
  - `apps/extension/src/lib/messaging/offscreen-handlers.ts`
  - `apps/extension/src/lib/messaging/protocol.ts`
  - `apps/extension/src/lib/translation/cache.ts`
  - `apps/extension/src/lib/storage/settings.ts`
  - `apps/extension/src/lib/runtime/feature-flags.ts`
- Planning artifacts:
  - `.planning/PROJECT.md`
  - `.planning/REQUIREMENTS.md`
  - `.planning/ROADMAP.md`
  - `.planning/phases/07-anylang-adapter-integration/07-CONTEXT.md`
  - `.planning/phases/06-provider-runtime-foundation/06-CONTEXT.md`

### Secondary (HIGH confidence)

- Prior milestone research:
  - `.planning/research/STACK.md`
  - `.planning/research/ARCHITECTURE.md`
  - `.planning/research/PITFALLS.md`
  - `.planning/research/SUMMARY.md`

</sources>

---

_Research completed: 2026-04-05_
_Ready for planning: yes_

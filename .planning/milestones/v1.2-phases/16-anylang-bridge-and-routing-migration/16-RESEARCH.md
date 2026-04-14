# Phase 16: AnyLang Bridge and Routing Migration - Research

<user_constraints>

## User Constraints (from CONTEXT.md)

### Locked Decisions

- **D-01:** LLM-facing `anylang` adapters should become thin consumers of the unified translation contract instead of owning provider-specific LLM invocation logic.
- **D-02:** `anylang` may keep translator-specific metadata, pair-support logic, and adapter-facing shaping where useful, but project-owned runtime code should own actual provider execution.
- **D-03:** Direct LLM fetcher ownership in `anylang`-facing adapters should be removed or reduced to compatibility glue only when needed for migration safety.
- **D-04:** Once an `anylang` adapter resolves a provider context for a call, `providerId + transport + baseUrl + model` should be treated as a hard pin for that call path.
- **D-05:** The router may still choose the provider before invocation, and page-level fast fallback may still occur after a hard provider failure, but the bridge itself must not silently swap providers mid-call.
- **D-06:** Route traces and cache identity must continue to reflect the exact pinned provider variant that actually executed.
- **D-07:** Phase 16 should focus on the LLM-facing `anylang` bridge and routing migration only.
- **D-08:** Classic `anylang` adapters such as `libretranslate` should remain separate adapters in this phase unless a narrow compatibility change is required by the new bridge.
- **D-09:** Broader `anylang` adapter normalization or cleanup is deferred to later work and must not expand this phase beyond the roadmap goal.

### Claude's Discretion

- Exact contract method names, helper boundaries, and file/module layout for the bridge.
- Whether temporary compatibility wrappers are kept for one phase or removed immediately, as long as execution ownership moves to the unified contract.
- Whether existing `anylang` batch scheduling remains as an internal implementation detail temporarily while project-owned cache and route identity stay authoritative.

### Deferred Ideas (OUT OF SCOPE)

- Broader normalization of classic `anylang` adapters such as `libretranslate` onto the unified contract belongs to a later phase.
- Any wider `anylang` package cleanup that is not required for LLM-facing bridge migration is deferred.
  </user_constraints>

<phase_requirements>

## Phase Requirements

| ID       | Description                                                                                                                             | Research Support                                                                                                                          |
| -------- | --------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| ANYL-01  | `anylang`-backed translators can call the same unified translation contract instead of maintaining provider-specific LLM request paths. | Use `provider-status.ts` / `ai/dispatcher.ts` as the authoritative execution seam; keep `chatgpt.ts` metadata-only or compatibility-only. |
| ANYL-02  | `anylang` integrations preserve provider context such as model and endpoint selection when they call the unified translation contract.  | Preserve hard-pinned `providerId + transport + baseUrl + model` through router, dispatch, batch, and cache identity.                      |
| TRANS-03 | Provider routing, provider settings, cache identity, and selection traces remain accurate after the AI SDK migration.                   | Keep router and pipeline ownership in runtime code; use variant-aware cache keys and truthful route traces.                               |

</phase_requirements>

## Summary

Phase 16 is an ownership migration, not a new provider feature. The current codebase already has the correct project-owned seams for provider selection, provider execution, route traces, and cache identity. The part that still needs migration is the LLM-facing `anylang` ChatGPT-style adapter, which currently owns direct gateway fetcher behavior and batch scheduling. The router and fallback pipeline already understand provider context, variant identity, and fast-fallback semantics, so the phase should move execution into the unified runtime contract and leave `anylang` with metadata and compatibility glue only.

The main risk is split ownership. If `anylang` keeps deciding how to execute while the router/pipeline keeps deciding which provider was selected, route traces and cache keys will drift from the actual executed provider variant. The migration should therefore pin `providerId + transport + baseUrl + model` at the router boundary, pass that pinned context through the bridge, and keep cache identity and trace output aligned with the exact variant that ran.

**Primary recommendation:** move LLM-facing `anylang` execution behind the existing managed translation dispatcher, preserve pinned provider context end to end, and do not widen Phase 16 into a classic `anylang` cleanup pass.

## Standard Stack

### Core

| Library                     | Version   | Purpose                                                        | Why Standard                                                                                                                                                   |
| --------------------------- | --------- | -------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `anylang`                   | `3.3.3`   | Translator metadata, pair support, and legacy batch primitives | The upstream package already provides translator composition, batching, and cache helpers; the phase should use it for adapter shape, not execution ownership. |
| `ai`                        | `6.0.158` | AI SDK runtime used by provider dispatchers                    | The repo already routes provider execution through the AI SDK layer, so this remains the shared runtime abstraction.                                           |
| `@ai-sdk/openai-compatible` | `2.0.41`  | OpenAI-compatible provider wrapper for LM Studio               | The repo already uses it for the LM Studio provider; keep it as the canonical OpenAI-compatible seam.                                                          |
| `wxt`                       | `0.20.20` | Extension framework and build/runtime wrapper                  | The extension is already built on WXT, and the project instructions require `vp`-driven tooling around it.                                                     |
| `vite-plus`                 | `0.1.16`  | Unified project CLI for build/test/check commands              | The repo toolchain is standardized on `vp`, so planning and verification should stay within that wrapper.                                                      |

### Supporting

| Library                 | Version  | Purpose                                  | When to Use                                                                                                    |
| ----------------------- | -------- | ---------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `@browser-ai/web-llm`   | `2.1.7`  | Browser-side provider adapter for WebLLM | Relevant for the surrounding translation runtime, but not the main Phase 16 bridge target.                     |
| `@mlc-ai/web-llm`       | `0.2.82` | WebLLM inference engine                  | Needed indirectly by the browser AI stack already in the repo.                                                 |
| `ollama-ai-provider-v2` | `3.5.0`  | Ollama provider for the AI SDK           | Part of the broader provider execution stack that the bridge should not duplicate.                             |
| `domtranslator`         | `1.3.1`  | DOM translation engine                   | The fallback pipeline still consumes translated text through this engine.                                      |
| `svelte`                | `5.55.0` | UI framework for the extension surfaces  | The repo pins this version; registry latest is `5.55.3`, but this phase should not become a toolchain upgrade. |
| `typescript`            | `5.9.3`  | Type system and build-time checks        | The repo pins this version; registry latest is `6.0.2`, but Phase 16 should stay on the existing toolchain.    |

### Alternatives Considered

| Instead of                  | Could Use                                                   | Tradeoff                                                                                                      |
| --------------------------- | ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Project-owned dispatcher    | Direct `LLMTranslator` fetchers inside `anylang/chatgpt.ts` | Simpler locally, but duplicates provider execution and breaks pinned provider identity.                       |
| Shared runtime cache        | `anylang` scheduler-owned batch cache namespaces            | Convenient for batching, but it hides provider variant identity from the project-owned cache and trace model. |
| Router-owned execution refs | Adapter-owned provider swaps during translation             | Easier for the adapter, but it can silently change the executed provider and invalidate route traces.         |

**Installation:**

```bash
vp add anylang ai @ai-sdk/openai-compatible @browser-ai/web-llm @mlc-ai/web-llm ollama-ai-provider-v2 domtranslator
```

**Version verification:** Registry checks on 2026-04-12 showed `anylang@3.3.3`, `ai@6.0.158`, `@ai-sdk/openai-compatible@2.0.41`, `@browser-ai/web-llm@2.1.7`, `@mlc-ai/web-llm@0.2.82`, `ollama-ai-provider-v2@3.5.0`, `domtranslator@1.3.1`, `wxt@0.20.20`, and `vite-plus@0.1.16` are current. The repo still pins `svelte@5.55.0` and `typescript@5.9.3`; that toolchain delta should stay out of Phase 16 unless another phase explicitly upgrades it.

## Architecture Patterns

### Recommended Project Structure

```text
apps/extension/src/lib/translation/providers/anylang/
├── base.ts              # metadata factory and thin provider wrapper
├── chatgpt.ts           # LLM-facing bridge, no direct provider execution ownership
├── libretranslate.ts    # classic adapter, separate scope
├── scheduler.ts         # legacy batch helper for classic adapters only
├── fetcher.ts           # compatibility fetcher glue when needed
└── transport-policy.ts  # transport and setup policy gate
```

### Pattern 1: Metadata in AnyLang, Execution in Runtime

**What:** Keep `anylang` responsible for translator metadata, pair support, and adapter-facing shaping, while the project runtime owns the actual translation call.
**When to use:** LLM-facing adapters such as `chatgpt`.
**Example:**

```ts
// Source: apps/extension/src/lib/translation/provider-status.ts
await dispatchAiTranslate({
  providerId,
  sourceLang: request.sourceLanguage,
  targetLang: request.targetLanguage,
  text: request.text,
  model: context?.model,
  baseUrl: context?.baseUrl,
  transport: context?.transport,
});
```

### Pattern 2: Hard-Pinned Execution Ref

**What:** Resolve `providerId`, `transport`, `baseUrl`, and `model` once, then pass that exact ref through status, translate, and batch calls.
**When to use:** Any path that can hit remote, local-server, or browser-direct providers.
**Example:**

```ts
// Source: apps/extension/src/lib/ai/dispatcher.ts
return {
  providerId,
  transport: input.transport ?? AI_PROVIDER_TRANSPORT[providerId],
  host: options.currentHost ?? AI_PROVIDER_HOST[providerId],
  model: normalizeConfiguredValue(input.model) ?? modelFromSettings,
  baseUrl: normalizeConfiguredValue(input.baseUrl) ?? baseUrlFromSettings,
};
```

### Pattern 3: Variant-Aware Identity

**What:** Build cache keys and route traces from the exact executing provider variant, not just the provider id.
**When to use:** Translation cache, route traces, and batch namespaces.
**Example:**

```ts
// Source: apps/extension/src/lib/translation/providers/base.ts
const segments = [transport];
if (baseUrl) segments.push(`base=${baseUrl}`);
if (model) segments.push(`model=${model}`);
```

### Anti-Patterns to Avoid

- **Adapter-owned provider swapping:** do not let `anylang` pick a different provider after the router has already selected one.
- **Duplicate batch ownership:** do not keep a second authoritative batching and cache namespace inside the LLM-facing bridge.
- **Scope creep into classic adapters:** do not normalize `libretranslate` or other classic adapters unless the bridge needs a narrow compatibility fix.

## Don't Hand-Roll

| Problem                                                      | Don't Build                                                                   | Use Instead                                                                        | Why                                                                                                       |
| ------------------------------------------------------------ | ----------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| LLM request execution for `chatgpt`-style `anylang` adapters | Direct gateway fetchers and provider-specific request code inside the adapter | `dispatchAiTranslate` / `dispatchAiTranslateBatch` or a thin bridge on top of them | The runtime already owns provider selection, host selection, and execution context pinning.               |
| Batch scheduling and batch cache identity for the bridge     | A separate `anylang` scheduler cache namespace as the source of truth         | Project-owned batch dispatch plus shared provider variant identity                 | The fallback pipeline and cache layer already need truthful provider variants and route traces.           |
| Route-trace explanation inside adapter code                  | Ad hoc trace mutation in the adapter                                          | `router.ts`, `pipeline.ts`, and `route-trace.ts`                                   | The router and pipeline already encode the selected provider, fallback, cache hits, and restore behavior. |
| Provider enablement and transport checks                     | Per-adapter policy branches                                                   | `provider-status.ts` and `transport-policy.ts`                                     | Policy is already centralized and should stay centralized.                                                |

**Key insight:** `anylang` is useful as an adapter surface, but it should not be the system that decides which provider actually executed or what the authoritative cache key is.

## Runtime State Inventory

| Category            | Items Found                                                                                  | Action Required                                                                                              |
| ------------------- | -------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Stored data         | Translation cache entries exist in browser storage, keyed by `providerId + providerVariant`. | No data migration. Keep the variant format stable so the bridge only changes code paths, not stored records. |
| Live service config | None. No external service UI or database state was found for the anylang bridge itself.      | None.                                                                                                        |
| OS-registered state | None. No launchd, systemd, pm2, or task-scheduler registrations were found for this phase.   | None.                                                                                                        |
| Secrets/env vars    | None. No env var or secret key names tied to the anylang bridge were found.                  | None.                                                                                                        |
| Build artifacts     | None. No generated artifact or installed-package rename was required for this migration.     | None.                                                                                                        |

## Common Pitfalls

### Pitfall 1: Mid-Call Provider Swaps

**What goes wrong:** The adapter resolves one provider, then silently uses a different one for the actual request.
**Why it happens:** Execution ownership is split between the adapter and runtime code.
**How to avoid:** Pin `providerId + transport + baseUrl + model` once and pass it through every call path.
**Warning signs:** Route traces mention one variant while cache keys or logs show another.

### Pitfall 2: Batch Path Divergence

**What goes wrong:** Single-text and batch translation use different provider context or model resolution.
**Why it happens:** The adapter keeps its own batch scheduler or fetcher logic.
**How to avoid:** Route batch execution through the same pinned contract as single-text execution.
**Warning signs:** Batch results differ in provider/model from single-text results on the same request.

### Pitfall 3: Phase Scope Creep

**What goes wrong:** The bridge migration turns into a full `anylang` cleanup or classic adapter normalization pass.
**Why it happens:** `anylang` has multiple adapters, and the bridge work is easy to overextend.
**How to avoid:** Keep Phase 16 focused on the LLM-facing bridge and routing/cache identity only.
**Warning signs:** `libretranslate` or unrelated translator cleanup starts entering the plan.

## Code Examples

Verified patterns from official sources and repo code:

### AnyLang Translation Primitives

```text
// Source: https://github.com/translate-tools/core
// AnyLang exposes translators, batch scheduling, cache helpers, and custom fetcher/translator composition.
```

### Project-Owned Managed Translation Dispatch

```ts
// Source: apps/extension/src/lib/translation/provider-status.ts
export async function translateBatchWithManagedTranslationProvider(...) {
  if (isManagedAiTranslationProviderId(providerId)) {
    const result = await dispatchAiTranslateBatch(...);
    return result.texts;
  }
  return translateBatchWithRegisteredTranslationProvider(providerId, request, context);
}
```

### Route and Cache Identity

```ts
// Source: apps/extension/src/lib/translation/cache.ts
const key = [scope, hash, targetLanguage, providerId, providerVariant].join("::");
```

## State of the Art

| Old Approach                                                         | Current Approach                                                | When Changed                                                 | Impact                                                                                       |
| -------------------------------------------------------------------- | --------------------------------------------------------------- | ------------------------------------------------------------ | -------------------------------------------------------------------------------------------- |
| Direct `LLMTranslator` fetcher ownership in `anylang/chatgpt.ts`     | Managed translation dispatch in project runtime                 | Phase 13 to Phase 15 foundation, Phase 16 migration target   | Eliminates duplicate provider execution logic and keeps context pinning centralized.         |
| AnyLang scheduler as the visible batch owner for LLM-facing adapters | Shared runtime batch dispatch with variant-aware cache identity | Phase 15 variant identity work, Phase 16 cleanup target      | Keeps batch behavior aligned with the same provider variant used by single-text translation. |
| Adapter-side route explanation                                       | Router and pipeline owned route traces                          | Phase 13 route-trace foundation, Phase 15 provider expansion | Ensures route traces stay truthful after provider expansion and bridge migration.            |

**Deprecated/outdated:**

- `anylang` owning direct gateway fetchers for the LLM-facing ChatGPT adapter: replace with project-owned managed dispatch.
- `anylang` batch cache namespaces as the authoritative source of translation identity for the bridge: replace with runtime-owned variant identity.

## Open Questions

1. **Should `chatgpt.ts` keep a compatibility translator object, or should it become a thin bridge that delegates directly to managed translation helpers?**
   - What we know: the bridge must stop owning provider-specific request logic.
   - What's unclear: whether `createTranslator` remains a compatibility shim or is removed from the LLM-facing adapter.
   - Recommendation: prefer the smallest compatibility shim that preserves adapter metadata and pair support.

2. **Should `scheduler.ts` remain in use for classic adapters only, or should bridge batching move fully into runtime code?**
   - What we know: classic adapters such as `libretranslate` remain in scope only for compatibility.
   - What's unclear: whether the scheduler helper is still valuable for non-bridge adapters after migration.
   - Recommendation: keep it only if a classic adapter still depends on it; do not let it own bridge identity.

3. **Should routing/cache migration be a separate plan boundary from the bridge wiring?**
   - What we know: the roadmap already splits Phase 16 into bridge wiring and routing/cache migration.
   - What's unclear: whether the second plan needs any temporary glue from the first plan.
   - Recommendation: treat bridge wiring as prerequisite context, then remove obsolete seams in the second plan.

## Environment Availability

SKIPPED: no external dependencies were identified beyond the repo toolchain.

## Validation Architecture

### Test Framework

| Property           | Value                                                                                                                                                                          |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Framework          | Vitest via `vp test`                                                                                                                                                           |
| Config file        | none - tests are run through the `apps/extension/package.json` script                                                                                                          |
| Quick run command  | `vp run extension#test -- src/lib/translation/providers/base.test.ts src/lib/translation/router.test.ts src/lib/translation/route-trace.test.ts src/lib/ai/dispatcher.test.ts` |
| Full suite command | `vp run extension#check && vp run extension#build && vp run extension#test`                                                                                                    |

### Phase Requirements -> Test Map

| Req ID   | Behavior                                                                           | Test Type        | Automated Command                                                                                                                          | File Exists?                                                      |
| -------- | ---------------------------------------------------------------------------------- | ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------- |
| ANYL-01  | AnyLang-facing adapters delegate translation execution to the unified contract.    | unit             | `vp run extension#test -- src/lib/translation/providers/anylang/chatgpt.test.ts`                                                           | No - Wave 0 gap                                                   |
| ANYL-02  | Provider context pins model and endpoint through single and batch translation.     | unit/integration | `vp run extension#test -- src/lib/translation/providers/base.test.ts src/lib/ai/dispatcher.test.ts`                                        | Yes for supporting seams, but bridge-specific coverage is missing |
| TRANS-03 | Routing, cache identity, and selection traces remain accurate after the migration. | integration      | `vp run extension#test -- src/lib/translation/router.test.ts src/lib/translation/route-trace.test.ts src/lib/translation/pipeline.test.ts` | Partially - router and trace exist, pipeline coverage is missing  |

### Sampling Rate

- Per task commit: `vp run extension#test -- src/lib/translation/providers/base.test.ts src/lib/translation/router.test.ts src/lib/translation/route-trace.test.ts src/lib/ai/dispatcher.test.ts`
- Per wave merge: `vp run extension#check && vp run extension#build && vp run extension#test`
- Phase gate: full suite green before `/gsd:verify-work`

### Wave 0 Gaps

- `apps/extension/src/lib/translation/providers/anylang/chatgpt.test.ts` - bridge delegation and context pinning coverage for ANYL-01 and ANYL-02.
- `apps/extension/src/lib/translation/pipeline.test.ts` - fallback pipeline and cache identity coverage for TRANS-03.
- `apps/extension/src/lib/messaging/offscreen-handlers.test.ts` - offscreen batch routing coverage if the bridge path still reaches offscreen batching.
- `apps/extension/src/lib/translation/provider-status.test.ts` - direct coverage for the managed translation contract seam if the plan introduces a new wrapper.

## Sources

### Primary (HIGH confidence)

- `.planning/phases/16-anylang-bridge-and-routing-migration/16-CONTEXT.md` - locked phase decisions and scope.
- `.planning/ROADMAP.md` - Phase 16 goal, split, and success criteria.
- `.planning/REQUIREMENTS.md` - ANYL-01, ANYL-02, and TRANS-03.
- `apps/extension/src/lib/translation/providers/anylang/base.ts` - adapter factory, metadata, batch hook seam.
- `apps/extension/src/lib/translation/providers/anylang/chatgpt.ts` - current LLM-facing adapter with direct gateway fetcher ownership.
- `apps/extension/src/lib/translation/providers/anylang/fetcher.ts` - compatibility fetcher glue used by classic adapters.
- `apps/extension/src/lib/translation/providers/anylang/scheduler.ts` - anylang scheduler-backed batch executor and namespace cache.
- `apps/extension/src/lib/translation/providers/anylang/transport-policy.ts` - anylang transport policy gate.
- `apps/extension/src/lib/translation/provider-status.ts` - managed translation contract seam.
- `apps/extension/src/lib/translation/router.ts` - provider selection, policy, and attempt trace ownership.
- `apps/extension/src/lib/translation/pipeline.ts` - fallback execution, fast fallback, and route trace updates.
- `apps/extension/src/lib/translation/cache.ts` - translation cache key and provider variant identity.
- `apps/extension/src/lib/translation/types.ts` - route trace and result shape.
- `apps/extension/src/lib/translation/providers/base.ts` - provider registry, variant identity, and registered provider ownership.
- `apps/extension/src/lib/ai/dispatcher.ts` - pinned execution ref resolution and provider execution dispatch.
- `https://github.com/translate-tools/core` - AnyLang README and primitive descriptions.
- `https://www.npmjs.com/package/anylang` - current registry version and package metadata.
- `https://www.npmjs.com/package/ai` - current registry version and AI SDK metadata.
- `https://www.npmjs.com/package/@ai-sdk/openai-compatible` - current registry version and OpenAI-compatible provider metadata.
- `https://www.npmjs.com/package/wxt` - current registry version and extension framework metadata.
- `https://www.npmjs.com/package/vite-plus` - current registry version and project toolchain metadata.
- `https://www.npmjs.com/package/@browser-ai/web-llm` - current registry version for the browser AI wrapper.
- `https://www.npmjs.com/package/ollama-ai-provider-v2` - current registry version for the Ollama provider.
- `https://www.npmjs.com/package/domtranslator` - current registry version for the DOM translation engine.

### Secondary (MEDIUM confidence)

- None.

### Tertiary (LOW confidence)

- None.

## Metadata

**Confidence breakdown:**

- Standard stack: HIGH - verified against repo lockfile, `vp info`, and official package/repo sources.
- Architecture: HIGH - supported by local code seams plus AnyLang upstream docs.
- Pitfalls: HIGH - directly derived from current router, pipeline, cache, and adapter implementations.

**Research date:** 2026-04-12
**Valid until:** 2026-05-12

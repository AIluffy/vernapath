# Pitfalls Research

**Domain:** Risks when adding `anylang` and `domtranslator` to a Native First browser extension
**Researched:** 2026-04-05
**Confidence:** HIGH

## Critical Pitfalls

### 1. Hard-coded provider IDs spread across the app

**Where it shows up now:**

- `apps/extension/src/lib/translation/providers/base.ts`
- `apps/extension/src/lib/storage/settings.ts`
- `apps/extension/src/lib/messaging/protocol.ts`
- `apps/extension/src/lib/shared/runtime-summary.ts`

**Why this matters:**

Adding one new provider currently means touching type unions, settings normalization, message contracts, UI option lists, and summary builders in multiple places. This creates regressions before the provider even executes.

**Prevention:**

- Refactor to a project-owned provider registry and metadata model before adding several new providers.
- Keep provider lifecycle and capability data discoverable from the registry, not from hard-coded switch statements.

### 2. Browser-direct remote providers can fail on CORS, CSP, or host-policy mismatches

**Why this matters:**

`anylang` explicitly supports custom `fetcher` because some translators do not work cleanly in browser environments. If this is ignored, providers will look “implemented” but fail in real extension contexts.

**Prevention:**

- Make transport mode explicit per provider.
- Gate unsupported `browser-direct` providers with clear skip reasons.
- Use `http-api` transport for providers that are not safe or reliable from the extension.

### 3. Third-party API key handling can become the weakest link

**Why this matters:**

ChatGPT / Gemini / DeepL-style providers often require secrets. The easiest implementation path is usually the wrong default for an extension.

**Prevention:**

- Do not treat extension local storage as the default secure credential store for premium providers.
- Mark remote-secret providers as advanced or gateway-backed.
- Build provider configuration and warnings before broad rollout.

### 4. `domtranslator` and the current manual mutation path can fight each other

**Where it shows up now:**

- `apps/extension/src/lib/translation/pipeline.ts`

**Why this matters:**

The current pipeline collects text nodes, mutates `textContent`, and writes translation cache entries directly. If `domtranslator` is bolted on top of that instead of replacing the mutation engine boundary, restore behavior and mutation tracking will become fragile.

**Prevention:**

- Introduce a dedicated DOM translation engine abstraction.
- Migrate one boundary at a time: route selection stays, mutation engine changes.
- Ensure only one engine owns translated-node state.

### 5. Dynamic DOM can cause recursive translation loops or stale restore state

**Why this matters:**

Persistent DOM translation relies on `MutationObserver`. The app already has its own runtime/session state. Without a clear owner, dynamic pages can oscillate between translated, updated, and restored states.

**Prevention:**

- Keep translated-state ownership in one place.
- Verify restore behavior on pages with frequent DOM churn.
- Ensure extension-owned UI roots are ignored by the DOM engine.

### 6. Provider-level batching and cache keys can become semantically wrong

**Where it shows up now:**

- `apps/extension/src/lib/translation/cache.ts`

**Why this matters:**

Current cache keys include `providerId`, but future providers will also differ by transport, model, remote endpoint, and prompt strategy. If these variables are ignored, cache reuse can return the wrong translation variant.

**Prevention:**

- Expand cache identity to include transport and provider-variant dimensions.
- Keep compatibility rules explicit rather than assuming one provider ID means one output shape.

### 7. More providers can silently erode `Native First`

**Why this matters:**

Once provider choice becomes broader, there is a product temptation to “just translate” instead of preserving native switching logic.

**Prevention:**

- Keep routing policy native-first and explicit.
- Keep diagnostics showing why translation fallback was entered.
- Verify that remote providers never run when native switching succeeds.

### 8. Verification surface grows faster than the implementation surface

**Why this matters:**

The milestone is not complete when one provider translates one page. It is complete when provider setup, transport failure, dynamic DOM, restore, cache, and fallback reasons all behave predictably.

**Prevention:**

- Limit initial provider set.
- Add milestone-specific verification checklist and release cases.
- Include failure-mode testing for unsupported transports and provider downgrade behavior.

## Phase-Specific Warnings

### Phase 6

- Do not migrate provider IDs partially; mixed hard-coded and dynamic provider state will be worse than either model alone.

### Phase 7

- Do not ship many adapters before transport policy exists.
- Do not assume every `anylang` translator is browser-safe just because it has a fetch interface.

### Phase 8

- Do not let both the manual pipeline and `domtranslator` mutate the same nodes indefinitely.
- Do not forget restore semantics when language mode changes back to original or native.

### Phase 9

- Do not normalize provider configuration into one flat schema that hides provider-specific requirements.
- Do not present premium remote providers without privacy and credential warnings.

### Phase 10

- Do not close the milestone on “happy path only” verification.
- Include degraded and blocked transport scenarios in the final checklist.

## Sources

- [AnyLang npm package](https://www.npmjs.com/package/anylang)
- [translate-tools/domtranslator](https://github.com/translate-tools/domtranslator)
- Local codebase and current `.planning/codebase/` docs

---

_Pitfall research for: provider expansion and persistent DOM translation_
_Researched: 2026-04-05_

# Codebase Concerns

**Analysis Date:** 2026-04-05

## Tech Debt

**Runtime summary and dashboard state aggregation are still change hotspots:**

- Issue: `apps/extension/src/lib/shared/runtime-summary.ts`, `apps/extension/src/lib/shared/provider-summary.ts`, `apps/extension/src/lib/shared/dashboard-summary.ts`, and `apps/extension/src/lib/shared/app-settings-summary.ts` each assemble overlapping slices of provider, cache, capability, and settings state
- Why: the dashboard surfaces grew around a unified diagnostics/settings experience, and new UI needs were added by extending read models instead of carving out smaller selectors
- Impact: small feature changes tend to touch multiple orchestrator-style modules, which increases regression risk and makes refresh behavior harder to reason about
- Fix approach: define a smaller set of canonical summary builders, then have popup/options/sidepanel compose from those instead of maintaining parallel aggregators

**Settings storage still carries compatibility aliases instead of a formal migration path:**

- Issue: `apps/extension/src/lib/storage/settings.ts` still treats `defaultFallbackProvider` and `enableSiteRecipeCache` as live compatibility aliases while normalizing provider ids on every read
- Why: persisted browser storage from earlier iterations still needs to load without breaking user settings
- Impact: canonical behavior is harder to audit because legacy keys remain part of the runtime contract instead of being migrated once
- Fix approach: add an explicit settings schema version and one-time migration, then remove alias handling after the old data window is retired

**WASM NMT remains a lifecycle-ready scaffold more than a production offline translator:**

- Issue: `apps/extension/src/lib/translation/providers/wasm-nmt-runtime.ts` still translates via a small token dictionary plus a fixed supported-pair list
- Why: the project needed a deterministic offline fallback with provider-state semantics before integrating a heavier real model/runtime
- Impact: provider routing, diagnostics, and UI can look more complete than the actual offline translation quality warrants
- Fix approach: keep the interface stable, but replace the demo translator with a real offline model pipeline and a more accurate capabilities surface

## Known Bugs

**Offscreen-dependent tasks still fail outright on browsers without offscreen support:**

- Symptoms: provider initialization, provider warmup, WebLLM lifecycle actions, and batched translation requests fail instead of degrading gracefully
- Trigger: any path that reaches `requestOffscreenTask()` and then `runOffscreenTask()` when `supportsOffscreen()` is false, including dashboard provider actions and WebLLM state queries
- Workaround: use a Chromium target that exposes `chrome.offscreen`, or avoid flows that require WebLLM/offscreen batch execution
- Root cause: `apps/extension/src/lib/browser/offscreen.ts` returns early from document creation when offscreen is unavailable, but still sends `offscreen.task.local` messages that only the offscreen document registers handlers for
- Blocked by: implementing a background- or in-page execution fallback for offscreen task types

**Large translation batches are coupled to offscreen even for providers that can run without it:**

- Symptoms: page fallback translation can fail on offscreen-less targets once the batch is large enough, even when the selected provider is `ollama`
- Trigger: `apps/extension/src/lib/translation/pipeline.ts` sends `translation.batch` through offscreen whenever `candidateTexts.length >= 8`
- Workaround: keep batches small enough to stay on the per-text path, or use Chromium where offscreen is available
- Root cause: batch size is treated as a proxy for "heavy work" and routes through offscreen unconditionally, rather than considering the actual provider/runtime requirements
- Blocked by: separating "needs batching" from "needs offscreen host" in the translation pipeline

## Security Considerations

**The extension still operates with broad page access:**

- Risk: `apps/extension/wxt.config.ts` declares `host_permissions: ["<all_urls>"]` plus `storage`, `activeTab`, `tabs`, and `offscreen`, so a bug in content-side logic can affect arbitrary pages
- Current mitigation: product flow remains narrowly scoped to language detection, native switching, and explicit fallback translation rather than generic automation
- Recommendations: keep content-script writes tightly bounded, continue isolating browser capability logic under `apps/extension/src/lib/browser`, and revisit narrower host access once supported flows stabilize

**Ollama endpoint configuration can expand the trust boundary beyond localhost:**

- Risk: `apps/extension/src/lib/storage/settings.ts` lets users change `ollamaBaseUrl`, and `apps/extension/src/lib/ai/providers/ollama.ts` will send translation/generation payloads to that configured endpoint
- Current mitigation: the default is `http://127.0.0.1:11434`, there is no hidden remote default, and the endpoint is surfaced in the settings UX
- Recommendations: validate or warn on non-local hosts, make the privacy implication explicit in UI copy, and keep timeouts/failure reporting strict

## Performance Bottlenecks

**Fallback translation still traverses and mutates the live page DOM directly:**

- Problem: `apps/extension/src/lib/translation/pipeline.ts` walks `document.body`, normalizes visible text nodes, performs per-text cache lookups, then rewrites the original DOM
- Measurement: no dedicated benchmark is checked in; cost still depends on document size, text density, and whether cache misses trigger provider work
- Cause: the fallback path favors minimal architecture over detached rendering, overlay composition, or more selective page region targeting
- Improvement path: benchmark representative pages, reduce serial cache/storage work, and add stronger guards for very large or highly dynamic documents

**Diagnostics refresh can trigger provider lifecycle work while building summaries:**

- Problem: provider status reads in `apps/extension/src/lib/translation/provider-status.ts` may auto-initialize WASM NMT or warm WebLLM, and those results are then pulled into dashboard summaries
- Measurement: no separate timing is recorded for summary refresh vs. provider lifecycle actions
- Cause: the same status helpers are used for both passive diagnostics and operational readiness, so read paths can become side-effecting
- Improvement path: split passive snapshot reads from lifecycle-mutating checks, then instrument summary refresh as its own metric

## Fragile Areas

**Background/content/offscreen messaging contract:**

- Why fragile: `apps/extension/src/lib/messaging/protocol.ts`, `apps/extension/src/lib/messaging/rpc.ts`, `apps/extension/src/lib/messaging/background-handlers.ts`, and `apps/extension/src/lib/messaging/offscreen-handlers.ts` must all stay aligned across multiple extension contexts
- Common failures: mismatched discriminated-union payloads, code paths that assume the offscreen entrypoint exists, and browser-specific runtime behavior that static typing does not catch
- Safe modification: update protocol types and all handlers together, then validate in a real browser target instead of assuming compile-time safety is sufficient
- Test coverage: no automated messaging tests were found under `apps/extension/src`

**Provider routing and summary semantics:**

- Why fragile: selection logic is spread across `apps/extension/src/lib/translation/router.ts`, `apps/extension/src/lib/translation/provider-status.ts`, `apps/extension/src/lib/shared/provider-summary.ts`, and `apps/extension/src/lib/shared/runtime-summary.ts`
- Common failures: a status read changes lifecycle state, provider ordering shifts indirectly through settings flags, and UI explanations drift from the route that the pipeline actually used
- Safe modification: keep routing policy explicit, avoid mutating provider state during diagnostic-only reads, and verify both route choice and surfaced explanation text after edits
- Test coverage: no unit coverage was found for provider route decisions or lifecycle transitions

## Scaling Limits

**Provider and mode permutations are growing faster than the abstractions:**

- Current capacity: the router coordinates `ollama`, `wasm-nmt`, and `webllm` across startup modes, preferred-provider flags, offline preferences, browser constraints, and optional allowed/excluded provider lists
- Limit: each new provider, mode, or policy flag adds more branches to routing, summary generation, onboarding, and settings normalization
- Symptoms at limit: harder-to-explain provider selection, more edge-case readiness states, and more UI drift between diagnostics and actual runtime behavior
- Scaling path: push more capability and policy data into provider adapters, keep route policy table-driven, and reduce duplicated provider reasoning across summary modules

**Browser storage is carrying more mixed responsibilities over time:**

- Current capacity: `browser.storage.local` stores settings, caches, metrics, logs, provider runtime state, and tab/session-adjacent summary state
- Limit: storage reads and writes become a shared bottleneck as more diagnostics, cache entries, and provider snapshots accumulate
- Symptoms at limit: slower summary refreshes, more churn from frequent persistence, and harder cleanup/pruning semantics between unrelated data types
- Scaling path: keep pruning strict, separate hot operational state from slower diagnostics snapshots, and consider reducing write frequency for metrics/log paths

## Dependencies at Risk

**Browser platform capabilities remain uneven across supported build targets:**

- Risk: the extension can build for Firefox, but the runtime still leans heavily on Chromium-style offscreen and WebGPU capabilities surfaced in `apps/extension/src/lib/browser/target.ts`
- Impact: build-time support looks broader than runtime feature parity, especially for WebLLM and offscreen-heavy provider flows
- Migration plan: keep capability checks centralized, make degradation paths explicit, and avoid treating "builds on target browser" as equivalent to "full feature support"

**WebLLM integration still carries bundle and platform risk:**

- Risk: `.planning/STATE.md` still calls out build warnings around WebLLM chunk size and browser externalization of Node `url`, and `@mlc-ai/web-llm` remains one of the heaviest runtime dependencies in the extension
- Impact: build output, startup cost, and browser-specific runtime behavior can regress even when app-level TypeScript changes look small
- Migration plan: keep WebLLM isolated behind the existing host/adapter layers, monitor build warnings as part of milestone planning, and avoid spreading direct engine assumptions outside the runtime modules

## Missing Critical Features

**Automated regression coverage for the extension runtime:**

- Problem: there are still no checked-in tests covering messaging, provider routing, native switch resolution, or fallback translation behavior
- Current workaround: rely on `vp run extension#check`, `vp run extension#build`, and manual browser validation
- Blocks: safer refactors in `apps/extension/src/lib/messaging`, `apps/extension/src/lib/language`, `apps/extension/src/lib/translation`, and `apps/extension/src/lib/shared`
- Implementation complexity: medium

**A first-class execution path for offscreen-less browsers:**

- Problem: Firefox-targeted builds and any browser without `chrome.offscreen` still lack a dependable alternative for WebLLM lifecycle and batched translation work
- Current workaround: use Chromium for the richer runtime path or avoid features that require offscreen task dispatch
- Blocks: credible cross-browser support for diagnostics and enhanced fallback providers
- Implementation complexity: medium

## Test Coverage Gaps

**Messaging and browser-context coordination:**

- What's not tested: the end-to-end contract between `apps/extension/src/lib/messaging/protocol.ts`, background handlers, content handlers, and offscreen handlers
- Risk: cross-context regressions only surface during manual runtime testing in the browser
- Priority: high
- Difficulty to test: medium to high because it spans multiple extension contexts and browser APIs

**Provider lifecycle, routing, and summary consistency:**

- What's not tested: readiness transitions, route selection, and the consistency of the explanation surfaced by runtime/provider summaries for `ollama`, `wasm-nmt`, and `webllm`
- Risk: provider state and UI diagnostics can drift apart without an obvious compile-time failure
- Priority: high
- Difficulty to test: medium because the flows mix persisted state, environment capability checks, and provider lifecycle side effects

---

_Concerns audit: 2026-04-05_
_Update as issues are fixed or new ones discovered_

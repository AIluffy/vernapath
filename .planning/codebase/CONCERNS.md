# Codebase Concerns

**Analysis Date:** 2026-03-27

## Tech Debt

**Extension source reorganization is complete, but path coupling is still manual:**

- Issue: shared extension code has moved to `apps/extension/src/lib`, `apps/extension/src/components`, `apps/extension/src/assets/styles`, and `apps/extension/src/utils`, but the layout is still coupled across `apps/extension/AGENTS.md`, `apps/extension/README.md`, `apps/extension/wxt.config.ts`, `apps/extension/tsconfig.json`, and `apps/extension/tailwind.config.js`
- Why: the reorganization was done in code and config, but there is no automated guard that asserts those files stay aligned
- Impact: future moves can silently break alias resolution, Tailwind scanning, or contributor guidance even if the app still compiles locally
- Fix approach: add a small structural verification check or keep one canonical source-of-truth for extension paths and derive the rest

**Settings and provider ids still carry compatibility aliases:**

- Issue: `apps/extension/src/lib/storage/settings.ts` and `apps/extension/src/lib/ai/capabilities.ts` still normalize legacy values like `defaultFallbackProvider`, `enableSiteRecipeCache`, and `mock-translation`
- Why: existing browser storage may still contain older keys and provider ids
- Impact: runtime behavior is harder to reason about because the canonical settings model still has to absorb historical data
- Fix approach: add an explicit settings schema/version migration and remove alias handling after one migration window

**Runtime summary is still a large orchestration/read model:**

- Issue: `apps/extension/src/lib/shared/runtime-summary.ts` pulls together permissions, browser capabilities, cache state, provider state, logs, metrics, session state, and settings for all dashboard surfaces
- Why: popup, options, and sidepanel intentionally consume one unified summary payload
- Impact: the file is a change hotspot, and even small UI additions can increase the number of stateful dependencies touched per refresh
- Fix approach: split stable summary sections into focused selectors or cached subqueries before the dashboard grows further

## Known Bugs

**Offscreen-dependent tasks do not have a non-offscreen fallback path:**

- Symptoms: provider warmup/status tasks and batched translation can fail on targets that do not expose `chrome.offscreen`
- Trigger: any path that calls `requestOffscreenTask()` in `apps/extension/src/lib/messaging/rpc.ts`, especially from `apps/extension/src/lib/translation/pipeline.ts` and `apps/extension/src/lib/shared/runtime-summary.ts`
- Workaround: use Chromium targets where `apps/extension/src/lib/browser/target.ts` reports offscreen support, or avoid flows that require batch/offscreen work
- Root cause: `apps/extension/src/lib/browser/offscreen.ts` skips document creation when offscreen is unavailable, but still sends `offscreen.task.local` messages that only `apps/extension/src/entrypoints/offscreen/main.ts` can service
- Blocked by: implementing an in-background or in-page execution fallback for offscreen tasks

**WebLLM can report a usable lifecycle while still running a placeholder transport:**

- Symptoms: status becomes `ready`, but generation can still be synthetic and return placeholder-shaped output
- Trigger: initializing `apps/extension/src/lib/ai/runtime/webllm-runtime.ts` without an actual `CreateMLCEngine` implementation on `globalThis`
- Workaround: prefer `ollama` for real local-model validation and treat WebLLM as a lifecycle stub unless the external engine is wired in
- Root cause: the current runtime intentionally falls back to an internal placeholder engine so UI and orchestration flows can be exercised before full integration

## Security Considerations

**The extension still requests broad page access:**

- Risk: `apps/extension/wxt.config.ts` grants `host_permissions: ["<all_urls>"]` plus `activeTab`, `tabs`, `offscreen`, and `sidePanel`
- Current mitigation: content behavior stays focused on language detection, native switching, and explicit translation fallback instead of generic page automation
- Recommendations: keep content scripts minimal, keep page writes tightly scoped, and revisit host narrowing once supported sites or flows stabilize

**Local inference endpoints are trusted runtime boundaries:**

- Risk: `apps/extension/src/lib/storage/settings.ts` defaults Ollama traffic to `http://127.0.0.1:11434`, and `apps/extension/src/lib/ai/providers/ollama.ts` assumes a cooperative local service
- Current mitigation: the endpoint is local-only by default and exposed in settings/UI instead of being hidden
- Recommendations: keep timeouts strict, surface connection failures clearly, and avoid expanding this trust model to remote hosts without explicit validation

## Performance Bottlenecks

**Fallback translation still walks and mutates the live page DOM:**

- Problem: `apps/extension/src/lib/translation/pipeline.ts` traverses `document.body`, batches candidate text nodes, and writes translations back into the original DOM
- Measurement: no benchmark is checked into the repo; runtime cost currently depends on page size and text density
- Cause: the fallback pipeline favors direct in-page translation over a detached render or overlay model
- Improvement path: add page-size guards, benchmark representative sites, and reduce repeated work for highly dynamic pages

**Dashboard refresh work is broad and stateful:**

- Problem: `apps/extension/src/lib/shared/runtime-summary.ts` refreshes multiple caches, provider states, tab session snapshots, logs, metrics, and permission summaries in one request path
- Measurement: not instrumented separately from the general metrics summary
- Cause: three extension surfaces share one rich summary object instead of incrementally loading sections
- Improvement path: separate frequently changing runtime signals from slower-moving diagnostics and cache the expensive sections

## Fragile Areas

**Background/content/offscreen messaging contract:**

- Why fragile: `apps/extension/src/lib/messaging/protocol.ts`, `apps/extension/src/lib/messaging/rpc.ts`, `apps/extension/src/lib/messaging/background-handlers.ts`, and `apps/extension/src/lib/messaging/offscreen-handlers.ts` must stay in lockstep
- Common failures: mismatched message shapes, unsupported browser contexts, and response paths that work only when the offscreen entrypoint is loaded
- Safe modification: change protocol types and handlers together, then validate in a real browser target instead of relying on static typing alone
- Test coverage: no automated extension messaging tests were found under `apps/extension`

**Provider routing and lifecycle coordination:**

- Why fragile: `apps/extension/src/lib/translation/router.ts` mixes provider priority rules, readiness checks, pair support checks, and auto-initialization/warmup behavior
- Common failures: a status check can mutate provider state, fallback ordering can change indirectly through settings, and router/UI expectations can drift
- Safe modification: keep provider selection rules explicit, avoid hidden side effects in status reads, and test each provider mode transition after router edits
- Test coverage: no unit coverage was found for routing or provider lifecycle transitions

## Scaling Limits

**Provider permutations grow quickly as the matrix expands:**

- Current capacity: the router and summary currently coordinate `ollama`, `wasm-nmt`, `webllm`, and `mock` across lite/enhanced modes and multiple preference flags
- Limit: every new provider or mode adds more conditional branches in `apps/extension/src/lib/translation/router.ts` and more presentation logic in `apps/extension/src/lib/shared/runtime-summary.ts`
- Symptoms at limit: harder-to-explain provider selection, more edge-case readiness states, and increasing UI/config drift
- Scaling path: narrow provider contracts further and move shared capability logic into reusable provider adapters

## Dependencies at Risk

**Browser platform capabilities remain uneven across targets:**

- Risk: the extension ships Chromium and Firefox builds from `apps/extension/package.json`, but runtime features still depend heavily on Manifest V3 APIs like offscreen documents and side panels
- Impact: cross-browser support can look broader in build tooling than it is in runtime behavior
- Migration plan: keep browser capability checks centralized in `apps/extension/src/lib/browser/target.ts` and add explicit degradation paths for unsupported targets

**Current offline runtimes are still partly scaffold implementations:**

- Risk: `apps/extension/src/lib/ai/runtime/webllm-runtime.ts` uses a placeholder engine when no external WebLLM factory is present, and `apps/extension/src/lib/translation/providers/wasm-nmt-runtime.ts` currently provides a lightweight demo-style translation path with a fixed language-pair list
- Impact: the UI can exercise provider lifecycle states before the underlying translation quality or runtime realism is production-ready
- Migration plan: keep placeholders obvious in status text and replace them behind the same provider interfaces rather than spreading runtime assumptions into the UI

## Missing Critical Features

**Automated extension regression coverage:**

- Problem: there are currently no test files under `apps/extension` covering messaging, native switch resolution, provider routing, or fallback translation
- Current workaround: manual verification via `vp run extension#check`, `vp run extension#build`, and browser smoke testing
- Blocks: safe refactors in `apps/extension/src/lib/messaging`, `apps/extension/src/lib/language`, and `apps/extension/src/lib/translation`
- Implementation complexity: medium

**A supported execution path for offscreen-less browsers:**

- Problem: the extension can build for Firefox, but offscreen-heavy flows still lack a first-class non-offscreen fallback
- Current workaround: use Chromium for full functionality or avoid flows that require provider warmup/batch translation
- Blocks: dependable multi-browser behavior for the extension's richer runtime features
- Implementation complexity: medium

## Test Coverage Gaps

**Messaging and browser-context coordination:**

- What's not tested: the end-to-end contract between `apps/extension/src/lib/messaging/protocol.ts`, background handlers, content handlers, and offscreen handlers
- Risk: browser-context regressions will surface only during manual runtime testing
- Priority: high
- Difficulty to test: medium to high because it spans extension APIs and multiple execution contexts

**Provider lifecycle and fallback semantics:**

- What's not tested: readiness transitions and route selection across `ollama`, `wasm-nmt`, `webllm`, and `mock`
- Risk: provider state can drift from what the dashboard and fallback pipeline expect
- Priority: high
- Difficulty to test: medium because the providers mix persisted state, environment checks, and runtime initialization

---

_Concerns audit: 2026-03-27_
_Update as issues are fixed or new ones discovered_

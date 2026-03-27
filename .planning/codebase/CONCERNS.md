# Codebase Concerns

**Analysis Date:** 2026-03-27

## Tech Debt

**Legacy storage normalization is still carrying old provider names:**

- Issue: `apps/extension/src/modules/storage/settings.ts` still normalizes `mock-translation` to `mock`
- Why: local storage may contain pre-refactor provider ids, and the migration path is intentionally soft
- Impact: the codebase still has one compatibility seam even after the aggressive AI-layer rewrite
- Fix approach: add a formal settings migration/version field, then retire the alias once legacy stores are no longer in the wild

**Runtime summary remains a large read model:**

- Issue: `apps/extension/src/modules/shared/runtime-summary.ts` still gathers capability, metrics, caches, provider state, permissions, and session data in one pass
- Why: the dashboard wants a single unified status payload
- Impact: the summary path is easy to extend but expensive to reason about and harder to split cleanly
- Fix approach: cache sub-sections independently or split the dashboard payload into smaller queries

**AI facade still blends health checks with execution fallback:**

- Issue: `apps/extension/src/modules/ai/facade.ts` probes provider readiness before generating or translating
- Why: the facade is intentionally defensive and wants to self-heal when providers are lagging
- Impact: status checks can be repeated and can become more expensive than callers expect
- Fix approach: separate passive state inspection from active readiness repair where possible

## Known Bugs

**No automated regression suite for the browser extension core flows:**

- Symptoms: native switching, fallback translation, provider selection, and offscreen messaging can regress without fast feedback
- Trigger: changes to `apps/extension/src/modules/language/*`, `apps/extension/src/modules/translation/*`, `apps/extension/src/modules/messaging/*`, or `apps/extension/src/modules/ai/*`
- Workaround: manual `vp run extension#check`, `vp run extension#build`, and browser smoke testing
- Root cause: the repo still lacks unit, integration, and E2E coverage for the main extension chain

**Generated build output can appear in the working tree during local development:**

- Symptoms: `.output/` and WXT-generated artifacts show up after building the extension
- Trigger: running `vp run extension#build` or local dev workflows
- Workaround: treat them as generated files and keep them out of manual edits
- Root cause: build artifacts are normal for the toolchain, but the repository relies on convention rather than a stricter automation gate

## Security Considerations

**Broad host permissions remain a deliberate but high-trust choice:**

- Risk: `apps/extension/wxt.config.ts` still grants wide page access, which is appropriate for a translation extension but increases blast radius
- Current mitigation: the product keeps page interaction focused on native switching and explicit fallback behavior
- Recommendations: keep injected logic minimal, keep offscreen/background boundaries strict, and revisit host scoping if the product surface narrows later

**Arbitrary page DOM interaction is inherently fragile:**

- Risk: `apps/extension/src/modules/language/*` and `apps/extension/src/modules/translation/pipeline.ts` operate on unknown page structure and text nodes
- Current mitigation: capability checks, verification, and runtime mode downgrades
- Recommendations: continue to keep DOM heuristics conservative and prefer observable failure over speculative page mutation

**Local model endpoints are environmental trust boundaries:**

- Risk: `apps/extension/src/modules/ai/providers/ollama.ts` probes `http://127.0.0.1:11434`, which assumes a local service and a cooperative machine
- Current mitigation: requests are local-only and time-bounded
- Recommendations: keep timeouts short, show provider status clearly, and avoid assuming endpoint shape stability

## Performance Bottlenecks

**Translation still walks the live page DOM at runtime:**

- Problem: `apps/extension/src/modules/translation/pipeline.ts` collects and mutates text nodes directly in the document body
- Impact: large or dynamic pages can turn simple fallback translation into a noticeable main-thread workload
- Why it happens: the extension favors direct, inspectable translation over a detached render pipeline
- Improvement path: add page-size guards, benchmark representative pages, and be selective about when batch translation is enabled

**Provider status checks can be chatty:**

- Problem: `apps/extension/src/modules/translation/router.ts`, `apps/extension/src/modules/shared/runtime-summary.ts`, and `apps/extension/src/modules/messaging/offscreen-handlers.ts` all query provider state
- Impact: repeated readiness probes may hit `apps/extension/src/modules/ai/runtime/webllm-runtime.ts`, `apps/extension/src/modules/ai/providers/ollama.ts`, and `apps/extension/src/modules/translation/providers/wasm-nmt.ts` more often than expected
- Why it matters: several status APIs also persist state snapshots, so inspection is not always free
- Improvement path: separate passive status reads from active initialization and cache the results more aggressively

## Fragile Areas

**Cross-context messaging is still the most brittle integration surface:**

- Why fragile: `apps/extension/src/modules/messaging/protocol.ts`, `apps/extension/src/modules/messaging/background-handlers.ts`, and `apps/extension/src/modules/messaging/offscreen-handlers.ts` must agree on payload shape, browser lifecycle, and timeout behavior
- Common failures: missing offscreen context, mismatched provider ids, or response handling that behaves differently across browsers
- Safe modification: change protocol and handlers together, then validate in a real browser session

**AI provider lifecycle is still in flux:**

- Why fragile: `apps/extension/src/modules/ai/providers/ollama.ts`, `apps/extension/src/modules/ai/providers/webllm.ts`, and `apps/extension/src/modules/ai/runtime/webllm-runtime.ts` each manage readiness differently
- Common failures: status reads can report `download-required`, `warming-up`, or `ready` in ways that do not align perfectly with UI expectations
- Safe modification: keep the AI facade contract narrow and avoid leaking runtime transport details into product code

**WASM NMT remains a special-case fallback:**

- Why fragile: `apps/extension/src/modules/translation/providers/wasm-nmt.ts` still owns its own runtime state and pair support model
- Common failures: offline fallback can look available, but only support a curated pair set or fail warmup on constrained browsers
- Safe modification: keep `wasm-nmt` isolated from AI provider abstractions and test its enabled/disabled states separately

## Scaling Limits

**Fallback routing grows with every new provider or mode:**

- Current capacity: the router handles `ollama`, `wasm-nmt`, `webllm`, and `mock`
- Limit: every new provider adds more branches in `apps/extension/src/modules/translation/router.ts` and more UI surface in `apps/extension/src/modules/shared/runtime-summary.ts`
- Symptoms at limit: more complicated selection reasons, more status permutations, and more maintenance cost for provider ordering
- Scaling path: keep provider contracts narrow and move reusable capability logic into the AI layer

**Recipe and heuristic drift will continue to accumulate:**

- Current capacity: site recipes and capability heuristics work well on known patterns
- Limit: DOM changes on target sites can invalidate both recipe matching and native switch heuristics quickly
- Symptoms at limit: more `llm`-assisted recipe generation, more fallback translation, and more manual recovery
- Scaling path: prioritize better fixture coverage and failure telemetry over expanding heuristics indiscriminately

## Dependencies at Risk

**Browser extension platform APIs remain version-sensitive:**

- Risk: Manifest V3, offscreen documents, and side panel behavior vary across browser targets
- Impact: provider runtime flows and message passing can diverge between Chrome, Edge, and Firefox
- Migration plan: keep capability checks in `apps/extension/src/modules/browser/*` and validate browser-specific paths explicitly

**WebLLM runtime is still partly placeholder-driven:**

- Risk: `apps/extension/src/modules/ai/runtime/webllm-runtime.ts` can fall back to a placeholder engine when no real runtime is present
- Impact: the UI may show a usable state while the underlying model integration is still synthetic in local development
- Migration plan: keep the placeholder transport clearly separated from real engine initialization and never treat it as production equivalence

## Missing Critical Features

**Automated tests for the extension flow are still missing:**

- Problem: there is still no stable test baseline for native switch, fallback routing, provider readiness, or cross-context messaging
- Current workaround: manual check/build and ad hoc browser validation
- Blocks: safe refactoring of router, provider runtime, and UI summary code
- Implementation complexity: medium, but foundational

**Operational diagnostics are still mostly manual:**

- Problem: provider state is visible in the dashboard, but there is no dedicated health history or alerting
- Current workaround: inspect `apps/extension/src/modules/shared/runtime-summary.ts` output and recent logs
- Blocks: quickly distinguishing environmental failure from code regression
- Implementation complexity: low to medium

## Test Coverage Gaps

**Core extension behavior:**

- What's not tested: capability resolution, native switching, translation fallback, AI provider routing, and offscreen task handling
- Risk: regressions will be discovered late and manually
- Priority: high
- Difficulty to test: medium because it spans DOM, browser APIs, and local storage

**Provider lifecycle and fallback semantics:**

- What's not tested: `ollama`, `webllm`, `mock`, and `wasm-nmt` availability transitions
- Risk: the UI can drift out of sync with actual readiness or fallback behavior
- Priority: high
- Difficulty to test: medium to high because the providers have different runtime assumptions

---

_Concerns audit: 2026-03-27_
_Update as issues are fixed or new ones discovered_

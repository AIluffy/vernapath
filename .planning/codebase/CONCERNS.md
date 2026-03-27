# Codebase Concerns

**Analysis Date:** 2026-03-27

## Tech Debt

**Starter website still present as product-adjacent noise:**

- Issue: `apps/website/` is still the default Vite starter and does not match the extension product domain
- Why: Workspace was initialized from a template and not yet fully curated
- Impact: Can confuse planning, maintenance, and future contributors about what is production-relevant
- Fix approach: Either remove `apps/website/` or repurpose it into a real companion surface/documented sandbox

**Legacy compatibility fields in settings:**

- Issue: `apps/extension/src/modules/storage/settings.ts` keeps aliases like `defaultFallbackProvider` and `enableSiteRecipeCache`
- Why: Backward compatibility for older stored settings shapes
- Impact: Extra branching and naming ambiguity in future settings work
- Fix approach: Add a migration/versioning story, then remove legacy aliases once old storage shapes are upgraded

## Known Bugs

**No executable regression suite for core flows:**

- Symptoms: Native switching, fallback translation, and cross-context messaging can regress without automated detection
- Trigger: Any change to `language/*`, `translation/*`, `messaging/*`, or browser adapters
- Workaround: Manual extension smoke testing and UAT
- Root cause: Test infrastructure has not been implemented yet

**Generated/build artifacts appear in the repo tree:**

- Symptoms: `apps/extension/.output/extension-0.1.0-chrome.zip` and `.wxt/*` are present locally during mapping
- Trigger: Building or preparing the extension
- Workaround: Treat them as generated and avoid editing by hand
- Root cause: Output policy is not clearly enforced via ignore rules at the workspace level

## Security Considerations

**Broad host permissions:**

- Risk: `"<all_urls>"` host permissions in `apps/extension/wxt.config.ts` grant the extension access across arbitrary pages
- Current mitigation: Product intent is clear and content UI is lightweight
- Recommendations: Keep injected logic minimal, document justification, and revisit whether narrower host matching can eventually work

**DOM interaction on arbitrary pages:**

- Risk: Content script heuristics and click automation can behave unpredictably across hostile or unusual DOMs
- Current mitigation: Native-first verification flow and runtime mode downgrades
- Recommendations: Add stronger guards, telemetry around false positives, and representative fixture tests

## Performance Bottlenecks

**Text-node translation runs against live page DOM:**

- Problem: `apps/extension/src/modules/translation/pipeline.ts` walks and mutates text nodes in the document body
- Measurement: No benchmarks were found
- Cause: Direct DOM traversal and batch translation are performed at runtime on arbitrary pages
- Improvement path: Add page-size guards, benchmark representative pages, and cache/memoize aggressively where safe

**Runtime summary aggregates many subsystems in one pass:**

- Problem: `apps/extension/src/modules/shared/runtime-summary.ts` reads settings, permissions, caches, providers, logs, metrics, and sessions together
- Measurement: No timings were found
- Cause: Diagnostic convenience is centralized into one large read-model
- Improvement path: Split expensive sections or lazily load diagnostics in the UI

## Fragile Areas

**Background/content/offscreen messaging chain:**

- Why fragile: Behavior spans multiple browser contexts with typed contracts and browser capability differences
- Common failures: Missing tab context, offscreen unsupported, message response mismatch, silent cross-context breakage
- Safe modification: Change `apps/extension/src/modules/messaging/protocol.ts` and handlers together, then run a real browser smoke pass
- Test coverage: None found

**Language switching orchestration:**

- Why fragile: Combines heuristics, DOM interaction, navigation, verification, cache promotion, and runtime metrics
- Common failures: False capability detection, unsupported target matching, partial switches, verification mismatches
- Safe modification: Keep changes localized and validate against multiple page shapes
- Test coverage: None found

## Scaling Limits

**Rule/recipe maintenance burden:**

- Current capacity: Works as long as heuristics, recipes, and provider choices keep pace with target sites
- Limit: Site-specific DOM drift can quickly degrade behavior
- Symptoms at limit: More LLM assists, more failed native switches, more translation fallback
- Scaling path: Better recipe tooling, fixture coverage, and telemetry on failure patterns

## Dependencies at Risk

**Manifest-v3 / browser API surface:**

- Risk: Offscreen and side panel APIs vary by browser target and evolve over time
- Impact: Core provider/runtime flows may behave differently across Chrome, Edge, and Firefox
- Migration plan: Keep capability checks in `apps/extension/src/modules/browser/*` and expand browser-specific validation

**Local-provider assumptions:**

- Risk: Ollama availability is environmental, not guaranteed
- Impact: Preferred fallback chain may degrade or feel inconsistent across machines
- Migration plan: Keep offline/browser-native fallbacks healthy and expose provider status clearly in diagnostics

## Missing Critical Features

**Automated test baseline:**

- Problem: The repo lacks unit/integration/E2E coverage for the main extension flows
- Current workaround: Manual build/check/UAT only
- Blocks: Confident refactoring of resolver/orchestrator/messaging/runtime-summary code
- Implementation complexity: Medium, but foundational

**Workspace curation:**

- Problem: Empty `packages/` and starter `apps/website/` make the repo boundary feel unresolved
- Current workaround: Humans infer that `apps/extension/` is the real product
- Blocks: Cleaner roadmaping and onboarding
- Implementation complexity: Low to medium

## Test Coverage Gaps

**Core extension behavior:**

- What's not tested: Resolver, native switching, provider routing, translation pipeline, runtime mode fallback
- Risk: Regressions will be discovered late and manually
- Priority: High
- Difficulty to test: Medium due to browser APIs and DOM-heavy flows

**Cross-browser/runtime compatibility:**

- What's not tested: Firefox-specific or offscreen-unsupported behavior
- Risk: Browser-target assumptions may ship unnoticed
- Priority: High
- Difficulty to test: Medium to high

---

_Concerns audit: 2026-03-27_
_Update as issues are fixed or new ones discovered_

# Testing Patterns

**Analysis Date:** 2026-03-27

## Test Framework

**Runner:**

- No active unit/integration/E2E test runner is currently represented by test files in the repository
- `vp test` is available at the workspace level, but it presently reports "No test files found"

**Assertion Library:**

- None in active use because no test suite is present yet

**Run Commands:**

```bash
vp test                         # Workspace test command (currently no test files)
vp check                        # Formatting, linting, and type-aware checks
vp run extension#check          # Extension type/Svelte validation
vp run extension#build          # Extension build smoke validation
vp run extension#smoke          # Extension check + build combo
```

## Test File Organization

**Location:**

- No `tests/`, `__tests__/`, `*.test.*`, or `*.spec.*` files were found in this mapping pass
- Current quality gates are build/type checks rather than executable behavioral tests

**Expected future structure (based on current layout):**

- Extension module tests would fit naturally alongside source modules under `apps/extension/src/modules/`
- UI/component tests, if added, would likely live near entrypoint surfaces or in a dedicated `apps/extension/src/**/*.test.ts`
- Browser-flow tests may need a separate E2E directory if extension automation is introduced

## Test Structure

**Current patterns:**

- Smoke validation is command-based rather than assertion-based
- Product verification today is mostly manual: build the extension, load it in the browser, and inspect popup/options/sidepanel/content-script behavior

**Practical validation paths already implied by docs:**

- `README.md` documents manual extension loading via `chrome://extensions`
- `apps/extension/AGENTS.md` expects `vp run extension#check` and `vp run extension#build` before wrapping up changes

## Mocking

**Framework:**

- No test mocking framework is in use yet

**What will likely need mocking when tests are added:**

- `browser.*` extension APIs
- `chrome.offscreen` capabilities in `apps/extension/src/modules/browser/offscreen.ts`
- DOM-heavy page probing in `apps/extension/src/modules/language/detection/*`
- Local provider/network integrations such as Ollama

**What should probably stay real in unit tests:**

- Locale normalization helpers in `apps/extension/src/modules/language/normalization/*`
- Routing/provider selection policy in `apps/extension/src/modules/translation/router.ts`
- Pure summary/formatting logic in `apps/extension/src/modules/shared/*`

## Fixtures and Factories

**Current state:**

- No shared fixtures/factories were found

**Likely future need:**

- HTML fixture pages for menu detection and switching
- Session/cache snapshots for runtime summary tests
- Provider status fixtures for route-selection and diagnostics tests

## Coverage

**Requirements:**

- No coverage target is enforced today
- Biggest current gap is absence of any executable behavioral safety net

**Highest-priority coverage opportunities:**

- `apps/extension/src/modules/language/resolver.ts`
- `apps/extension/src/modules/language/orchestrator.ts`
- `apps/extension/src/modules/translation/pipeline.ts`
- `apps/extension/src/modules/messaging/background-handlers.ts`
- `apps/extension/src/modules/shared/runtime-summary.ts`

## Test Types

**Unit Tests:**

- Best fit for locale normalization, provider routing, cache behavior, and mode-manager transitions

**Integration Tests:**

- Best fit for background/content/offscreen messaging contracts and resolver-to-orchestrator flows

**E2E Tests:**

- Valuable for extension loading, popup/settings flows, and representative page-language switching scenarios
- No Playwright/WebDriver-style setup is present yet

## Common Patterns

**Current repo reality:**

- "Check + build" is the de facto regression gate
- Manual UAT is still required for user-observable behaviors

**Recommendation baseline for future additions:**

- Add fast unit tests around pure modules first
- Add browser-API test doubles before attempting broad integration coverage
- Preserve the existing smoke commands as part of any future test matrix

---

_Testing analysis: 2026-03-27_
_Update when test tooling or patterns change_

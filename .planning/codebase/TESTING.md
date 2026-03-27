# Testing Patterns

**Analysis Date:** 2026-03-27

## Current Test Reality

**Runner**

- There is no active unit, integration, or E2E test suite in the repository today
- `vp test` exists at the workspace level, but current runs report that no test files are present

**Assertion library**

- No assertion library is currently in active use because there is no checked-in test suite

**Current validation commands**

```bash
vp run extension#check
vp run extension#build
vp run extension#smoke
vp test
vp run test -r
```

## What Is Actually Verified

**Extension smoke checks**

- `vp run extension#check` runs `svelte-check` for [apps/extension](/Users/zhangxueai/Projects/idea/translate/apps/extension)
- `vp run extension#build` runs the WXT production build and is the main packaging smoke test
- `vp run extension#smoke` chains check + build for a quick local regression pass

**Manual verification**

- The extension is still validated manually in the browser after build
- Entry points that typically need manual inspection are [apps/extension/src/entrypoints/popup](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/entrypoints/popup), [apps/extension/src/entrypoints/options](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/entrypoints/options), [apps/extension/src/entrypoints/sidepanel](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/entrypoints/sidepanel), and [apps/extension/src/entrypoints/page-language.content](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/entrypoints/page-language.content)

## Test Organization Gap

**Current state**

- No `tests/`, `__tests__/`, `*.test.*`, or `*.spec.*` files were found in the current repository map
- There is no dedicated `vitest.config.ts`, `playwright.config.ts`, or similar test runner config in the extension

**Likely future shape**

- Pure module tests would fit naturally beside the code they protect under [apps/extension/src/modules](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/modules)
- Browser-flow tests would likely need a dedicated E2E workspace if extension automation is introduced later
- UI component tests would likely live next to the corresponding Svelte entrypoint or in a small co-located `*.test.ts` file

## High-Value Targets

**Best first candidates for unit coverage**

- [apps/extension/src/modules/language/normalization](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/modules/language/normalization)
- [apps/extension/src/modules/language/resolver.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/modules/language/resolver.ts)
- [apps/extension/src/modules/language/orchestrator.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/modules/language/orchestrator.ts)
- [apps/extension/src/modules/translation/router.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/modules/translation/router.ts)
- [apps/extension/src/modules/translation/pipeline.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/modules/translation/pipeline.ts)
- [apps/extension/src/modules/shared/runtime-summary.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/modules/shared/runtime-summary.ts)

**Best integration targets**

- Messaging contracts in [apps/extension/src/modules/messaging](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/modules/messaging)
- Browser capability helpers in [apps/extension/src/modules/browser](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/modules/browser)
- AI provider selection and readiness flows in [apps/extension/src/modules/ai](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/modules/ai)

## Mocking And Fixtures

**What will need mocking**

- `browser.*` extension APIs
- Offscreen document behavior in [apps/extension/src/modules/browser/offscreen.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/modules/browser/offscreen.ts)
- Tab messaging in [apps/extension/src/modules/messaging/rpc.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/modules/messaging/rpc.ts)
- Local provider reachability and model readiness, especially Ollama and WebLLM flows

**What can stay real longer**

- Locale normalization helpers
- Cache key derivation
- Route selection policy in [apps/extension/src/modules/translation/router.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/modules/translation/router.ts)
- Pure formatting and summary assembly in [apps/extension/src/modules/shared/runtime-summary.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/modules/shared/runtime-summary.ts)

**Fixture ideas**

- HTML fixture pages for language menu detection
- Provider state snapshots for AI and `wasm-nmt`
- Tab/session snapshots for runtime summary rendering

## Coverage Gap

- No coverage threshold is enforced today
- The largest gap is the absence of executable behavioral tests around the Native First and fallback decision tree
- The current codebase relies on smoke validation rather than assertion-based regression protection

## Verification Workflow

**Current practice**

1. Make the change
2. Run `vp run extension#check`
3. Run `vp run extension#build`
4. Manually inspect the extension in the browser if the change affects runtime behavior

**Useful command references**

- [package.json](/Users/zhangxueai/Projects/idea/translate/package.json) defines the workspace-level `ready` script
- [apps/extension/package.json](/Users/zhangxueai/Projects/idea/translate/apps/extension/package.json) defines `check`, `build`, and `smoke`
- [apps/extension/AGENTS.md](/Users/zhangxueai/Projects/idea/translate/apps/extension/AGENTS.md) recommends `vp run extension#check` and `vp run extension#build` before wrapping up extension work

---

_Testing analysis: 2026-03-27_
_Update when test tooling or patterns change_

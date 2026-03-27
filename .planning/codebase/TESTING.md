# Testing Patterns

**Analysis Date:** 2026-03-27

## Test Framework

**Runner:**

- No checked-in unit, integration, or end-to-end test suite exists in the current repository state.
- Vite+ provides the standard `vp test` entrypoint and `pnpm-workspace.yaml` carries a `vitest` catalog entry, but there is no `vitest.config.*`, no `playwright.config.*`, and no test files for the runner to discover.
- Extension validation currently relies on package scripts in `apps/extension/package.json`: `check`, `build`, and `smoke`.

**Assertion Library:**

- No assertion library is in active use because there are no checked-in tests yet.
- When tests are added, project-wide guidance in `AGENTS.md` means JavaScript tests should import from `vite-plus/test`, not from `vitest` directly.

**Run Commands:**

```bash
vp check                         # Repo-wide format/lint/type checks
vp run extension#check          # Svelte + TS validation for the extension
vp run extension#build          # WXT production build smoke test
vp run extension#smoke          # extension check + build
vp test                         # Test runner entrypoint exists, but no tests are present today
```

## Test File Organization

**Location:**

- A repository search found no `tests/`, `__tests__/`, `*.test.*`, or `*.spec.*` files in the current tree.
- If tests are introduced, the current source layout suggests co-locating them beside the code they protect under `apps/extension/src/lib`, `apps/extension/src/components`, and `apps/extension/src/utils`.

**Naming:**

- No naming convention is established yet because no tests exist.
- The least disruptive fit would be co-located names like `resolver.test.ts`, `router.test.ts`, or `StartupDashboard.test.ts`.
- If browser-driven extension tests are added later, a dedicated top-level `e2e/` or app-scoped `apps/extension/e2e/` directory would be cleaner than mixing them into `src`.

**Structure:**

```text
apps/extension/src/
  lib/
    language/
      resolver.ts
      resolver.test.ts
  components/
    dashboard/
      StartupDashboard.svelte
      StartupDashboard.test.ts
  utils/
    index.ts
    index.test.ts
```

## Test Structure

**Suite Organization:**

```ts
import { describe, expect, it } from "vite-plus/test";
import { buildProviderPriority } from "~/lib/translation/router";

describe("buildProviderPriority", () => {
  it("keeps preferred fallback providers near the front", async () => {
    const result = await buildProviderPriority(settings, "lite");
    expect(result[0]).toBe("wasm-nmt");
  });
});
```

**Patterns:**

- There is no existing suite structure to mirror exactly.
- The most natural fit for this repo is small, focused tests around pure logic and decision outputs, especially functions that return typed `status` and `reason` fields.
- Use `beforeEach` and `afterEach` only when shared browser or storage mocks need reset; many helpers can stay single-test and data-driven.

## Mocking

**Framework:**

- No active mocking setup exists today.
- Future tests should use `vite-plus/test` mocking utilities so they stay aligned with the project toolchain.

**Patterns:**

```ts
import { vi } from "vite-plus/test";

vi.mock("~/lib/messaging/rpc", () => ({
  requestOffscreenTask: vi.fn(),
}));
```

**What to Mock:**

- `browser.*` extension APIs used in `apps/extension/src/lib/browser`, `apps/extension/src/lib/storage`, and message handlers
- Offscreen behavior and message transport in `apps/extension/src/lib/browser/offscreen.ts` and `apps/extension/src/lib/messaging/rpc.ts`
- Provider readiness and network-bound flows for `ollama`, `webllm`, and `wasm-nmt`
- DOM-heavy detection inputs when testing `apps/extension/src/lib/language/detection/dom-language-menu.ts`

**What NOT to Mock:**

- Pure normalization and matching helpers under `apps/extension/src/lib/language/normalization`
- Generic helpers in `apps/extension/src/utils/index.ts`
- Route and cache-key calculations when inputs can be constructed directly

## Fixtures and Factories

**Test Data:**

```ts
function createTranslationRequest(overrides = {}) {
  return {
    targetLanguage: "en",
    sourceLanguage: "auto",
    ...overrides,
  };
}
```

**Location:**

- No shared fixtures or factories exist today.
- Small factories can be co-located beside tests at first.
- If repeated DOM or provider-state fixtures appear, a shared test helper area under `apps/extension/src/test` would fit the current app-centric layout.

## Coverage

**Requirements:**

- No coverage target or enforcement exists today.
- No CI gate references coverage in the current repository files.

**Configuration:**

- There is no dedicated coverage config because there is no checked-in test suite.
- Coverage should be treated as future work after executable tests exist.

**View Coverage:**

```bash
# Not wired today because the repo has no test suite yet.
vp test
```

## Test Types

**Unit Tests:**

- Best first candidates are pure and near-pure helpers such as `apps/extension/src/lib/language/normalization/locale-normalizer.ts`, `apps/extension/src/lib/language/resolver.ts`, `apps/extension/src/lib/translation/router.ts`, and `apps/extension/src/utils/index.ts`.
- These areas have clear inputs and outputs and minimal browser coupling.

**Integration Tests:**

- Highest-value integration targets are message and runtime boundaries in `apps/extension/src/lib/messaging`, `apps/extension/src/lib/browser/offscreen.ts`, and `apps/extension/src/lib/shared/runtime-summary.ts`.
- These flows exercise the Native First path, fallback routing, and extension status aggregation without requiring a full browser harness immediately.

**E2E Tests:**

- No E2E harness exists today.
- If added, focus on the runtime surfaces under `apps/extension/src/entrypoints/popup`, `apps/extension/src/entrypoints/options`, `apps/extension/src/entrypoints/sidepanel`, and `apps/extension/src/entrypoints/page-language.content`.

## Common Patterns

**Async Testing:**

```ts
it("returns a structured route decision", async () => {
  const result = await resolveTranslationProviderRoute(request, context);
  expect(result.reason.length).toBeGreaterThan(0);
});
```

**Error Testing:**

```ts
it("rejects when a provider is missing", async () => {
  await expect(runOffscreenTask(payload)).rejects.toThrow("Missing provider");
});
```

## Current Verification Workflow

- For now, the practical regression gate is `vp run extension#check` followed by `vp run extension#build`.
- Manual runtime checks are still necessary for content-script UI, popup/options/sidepanel rendering, browser permissions, and Native First vs fallback behavior.
- The repo-level `ready` script in `package.json` assumes a broader future validation story, but today the extension smoke commands are the only established executable checks.

---

_Testing analysis: 2026-03-27_
_Update when test tooling or patterns change_

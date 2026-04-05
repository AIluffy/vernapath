# Testing Patterns

**Analysis Date:** 2026-04-05

## Test Framework

**Runner:**

- No checked-in unit, integration, or end-to-end test suite exists in the repository today.
- The toolchain exposes `vp test` at the root through Vite+, and `pnpm-workspace.yaml` includes a `vitest` catalog entry, but the repo does not contain a local `vitest.config.*`, `playwright.config.*`, `jest.config.*`, or any discovered `*.test.*` / `*.spec.*` files.
- Extension validation currently relies on executable quality gates in `apps/extension/package.json`: `check`, `build`, and `smoke`.

**Assertion Library:**

- No assertion library is in active use because there are no committed tests.
- If tests are introduced, repository guidance in `AGENTS.md` requires imports from `vite-plus/test` rather than direct `vitest` imports.

**Run Commands:**

```bash
vp check                    # Repo-wide format, lint, and type-aware validation
vp run extension#check      # Extension Svelte + TypeScript validation via svelte-check
vp run extension#build      # WXT production build
vp run extension#smoke      # Extension check + build smoke path
vp test                     # Test entrypoint exists, but no tests are discovered today
```

## Test File Organization

**Location:**

- A repository search found no `tests/`, `__tests__/`, `*.test.*`, or `*.spec.*` files under `apps/`, `packages/`, or the repo root.
- The extension source is organized by runtime and domain under `apps/extension/src/entrypoints`, `apps/extension/src/lib`, `apps/extension/src/components`, `apps/extension/src/hooks`, and `apps/extension/src/utils`, so co-locating future tests beside source files would fit the current structure.
- Browser-driven extension tests would be cleaner in a dedicated `apps/extension/e2e/` or top-level `e2e/` directory once a harness exists.

**Naming:**

- No naming convention is established yet because there are no committed tests.
- The least disruptive fit for this repository would be co-located names such as `router.test.ts`, `settings.test.ts`, `dashboard-page.test.ts`, or `FloatingLauncher.test.ts`.
- If browser-level flows are added later, suffixes like `.e2e.test.ts` or separate E2E directories would help distinguish them from pure module tests.

**Structure:**

```text
apps/extension/src/
  lib/
    translation/
      router.ts
      router.test.ts
  components/
    onboarding/
      OnboardShell.svelte
      OnboardShell.test.ts
  entrypoints/
    dashboard/
      routes/
        DashboardPage.svelte
        DashboardPage.test.ts
```

## Test Structure

**Suite Organization:**

```ts
import { describe, expect, it } from "vite-plus/test";
import { buildProviderPriority } from "~/lib/translation/router";

describe("buildProviderPriority", () => {
  it("moves the preferred provider to the front", async () => {
    const result = await buildProviderPriority(settings, "enhanced");
    expect(result[0]).toBe("ollama");
  });
});
```

**Patterns:**

- There is no active suite structure to mirror exactly, so the best future fit is small focused tests around decision functions with explicit outputs.
- Arrange/act/assert is a natural fit for this codebase because many modules return rich objects rather than mutating hidden global state.
- `beforeEach` and `afterEach` should be reserved for resetting browser mocks, storage state, or timers; many normalization and routing helpers can stay table-driven and self-contained.

## Mocking

**Framework:**

- No active mocking setup exists because there are no committed tests.
- Future tests should use `vi` from `vite-plus/test` so they match the mandated toolchain instead of importing from `vitest` directly.

**Patterns:**

```ts
import { vi } from "vite-plus/test";

vi.mock("~/lib/storage/settings", () => ({
  getSettings: vi.fn(),
}));
```

**What to Mock:**

- `browser.*` APIs used in `apps/extension/src/lib/browser/*`, `apps/extension/src/lib/storage/*`, and messaging handlers
- Offscreen transport and cross-context RPC boundaries in `apps/extension/src/lib/browser/offscreen.ts` and `apps/extension/src/lib/messaging/rpc.ts`
- Provider readiness and network- or runtime-bound behavior for `ollama`, `webllm`, and `wasm-nmt`
- DOM-heavy inputs for language detection and content-script behavior, especially under `apps/extension/src/lib/language/detection/*` and `apps/extension/src/entrypoints/page-language.content/*`

**What NOT to Mock:**

- Pure normalization helpers under `apps/extension/src/lib/language/normalization/*`
- Generic utilities in `apps/extension/src/utils/index.ts`
- Deterministic route ordering, cache-key, and settings-merging logic when direct inputs can exercise the real code cheaply

## Fixtures and Factories

**Test Data:**

```ts
function createTranslationRequest(overrides = {}) {
  return {
    sourceLanguage: "auto",
    targetLanguage: "en",
    text: "hello world",
    ...overrides,
  };
}
```

**Location:**

- No shared fixtures or factories exist today.
- The most natural starting point is local factory helpers inside each test file or next to a small cluster of related tests.
- If repeated provider-state fixtures, DOM snapshots, or protocol payloads emerge, a shared helper area such as `apps/extension/src/test/` would match the app-centric layout without forcing a separate package.

## Coverage

**Requirements:**

- No coverage threshold or enforcement exists in the checked-in repository.
- There is no CI workflow in `.github/workflows/` and no coverage gate referenced by `package.json` scripts.

**Configuration:**

- There is no dedicated coverage configuration because there is no executable test suite.
- Coverage should be considered future work after baseline unit and integration tests exist.

**View Coverage:**

```bash
# Not wired today because the repo has no committed tests or coverage config.
vp test
```

## Test Types

**Unit Tests:**

- Best initial targets are pure and near-pure helpers such as `apps/extension/src/lib/language/normalization/locale-normalizer.ts`, `apps/extension/src/lib/browser/dashboard-page.ts`, `apps/extension/src/lib/translation/router.ts`, `apps/extension/src/lib/shared/errors.ts`, and `apps/extension/src/utils/index.ts`.
- These modules have typed inputs and deterministic outputs with minimal browser coupling.

**Integration Tests:**

- Highest-value integration targets are the cross-context and stateful boundaries in `apps/extension/src/lib/messaging/*`, `apps/extension/src/lib/browser/offscreen.ts`, `apps/extension/src/lib/shared/runtime-summary.ts`, and `apps/extension/src/lib/storage/settings.ts`.
- These flows exercise Native First routing, fallback selection, provider readiness, and storage-backed summary aggregation without requiring a full browser harness immediately.

**E2E Tests:**

- No E2E harness exists today.
- If added, the highest-value user flows are onboarding and settings navigation in `apps/extension/src/entrypoints/dashboard`, content-script launcher behavior in `apps/extension/src/entrypoints/page-language.content`, and background-to-dashboard routing via `apps/extension/src/lib/browser/dashboard-page.ts`.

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
it("serializes unknown failures into extension errors", () => {
  expect(() => toExtensionError(new Error("boom"), fallbackError)).not.toThrow();
});

it("rejects when an offscreen task cannot be completed", async () => {
  await expect(requestOffscreenTask(payload)).rejects.toThrow();
});
```

**Snapshot Testing:**

- Snapshot testing is not used in the current repository.
- If tests are introduced, snapshots should be applied sparingly because most high-value flows here are stateful routing, browser integration, and explicit structured result objects rather than large presentational trees.

## Current Verification Workflow

- The practical regression gate today is `vp run extension#check` followed by `vp run extension#build`, with `vp run extension#smoke` combining the two at the app level.
- If a `.svelte` file changes, `apps/extension/AGENTS.md` also requires running `npx @sveltejs/mcp svelte-autofixer /absolute/path/to/file.svelte --svelte-version 5`.
- Manual browser validation is still required for content-script UI mounting, dashboard navigation, permissions, offscreen behavior, and Native First versus translation fallback behavior.
- The root `ready` script in `package.json` sketches a broader future quality gate, but the only established executable checks in the current tree are lint/format/type validation and the extension smoke build path.

---

_Testing analysis: 2026-04-05_
_Update when test patterns change_

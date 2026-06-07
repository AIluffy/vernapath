# Extension Agent Notes

This file applies specifically to [apps/extension](/Users/zhangxueai/Projects/idea/translate/apps/extension) and is the source of truth for extension-specific conventions. The repository-level [AGENTS.md](/Users/zhangxueai/Projects/idea/translate/AGENTS.md) keeps only project-wide tooling guidance.

## Source Layout

- Extension source lives under [src](/Users/zhangxueai/Projects/idea/translate/apps/extension/src).
- WXT entrypoints live under [src/entrypoints](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/entrypoints).
- The canonical tab-based extension page lives under [src/entrypoints/dashboard](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/entrypoints/dashboard) and owns the dashboard/settings route shell.
- Shared extension logic lives under [src/lib](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/lib).
- Domain logic lives under [src/lib/domains](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/lib/domains), grouped by user-facing capability such as AI, language, settings, and translation.
- Platform runtime and browser integration code lives under [src/lib/platform](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/lib/platform), including browser adapters, messaging, runtime state, and storage.
- Shared support modules live under [src/lib/support](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/lib/support), including debug tooling, diagnostics, observability, execution-provider plumbing, and shared helpers.
- Diagnostics-specific logic should live under [src/lib/support/diagnostics](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/lib/support/diagnostics).
- Runtime observability and summary-building logic should live under [src/lib/support/observability](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/lib/support/observability).
- Shared base UI components live under [src/components/ui](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/components/ui).
- Feature-specific Svelte components should live close to their owning entrypoint, such as [src/entrypoints/dashboard/components](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/entrypoints/dashboard/components).
- Feature-specific view-models and page orchestration helpers should also live close to their owning entrypoint, such as [src/entrypoints/dashboard/lib](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/entrypoints/dashboard/lib).
- Shared processed styles live under [src/assets/styles](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/assets/styles).
- Generic helpers live under [src/utils](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/utils).
- Extension runtime config lives at [src/app.config.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/app.config.ts).
- Project-root `modules/` is reserved for local WXT modules and must not be reused for app business code.

## Import Conventions

- Inside shared source directories, use `~/*` imports consistently.
- Shared business code should import from `~/lib/domains/*`, `~/lib/platform/*`, or `~/lib/support/*` based on ownership.
- Domain modules should import from `~/lib/domains/*`.
- Platform modules should import from `~/lib/platform/*`.
- Support modules should import from `~/lib/support/*`.
- Shared base UI components should import from `~/components/ui/*`.
- Feature-local components should prefer relative imports within the owning entrypoint tree.
- Generic helpers should import from `~/utils`.
- From [src/entrypoints](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/entrypoints) into shared code, use `~/*`.
- Local UI composition within a single entrypoint folder may keep relative imports such as `./App.svelte` or `./ui/LanguageSwitcher.svelte`.
- Do not reintroduce mixed alias and deep relative imports in the same module tree unless there is a very local reason.

## WXT Configuration Coupling

If source paths move again, update these files together:

- [wxt.config.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/wxt.config.ts)
- [tsconfig.json](/Users/zhangxueai/Projects/idea/translate/apps/extension/tsconfig.json)
- [tailwind.config.js](/Users/zhangxueai/Projects/idea/translate/apps/extension/tailwind.config.js)

Current expectations:

- `wxt.config.ts` uses `srcDir: "src"`
- `tsconfig.json` maps `~/*` to `./src/*`
- `tailwind.config.js` scans `./src/entrypoints/**/*`, `./src/components/**/*`, `./src/lib/**/*`, `./src/utils/**/*`, and `./src/assets/styles/**/*`

## Product Flow Guardrails

- Preserve `Native First`: resolve native site capability before attempting fallback translation.
- Preserve `Translation Fallback`: translation providers are fallback only, not the primary path.
- Preserve `LLM as enhancer`: LLM-assisted detection supplements heuristic evidence and must not replace the resolver pipeline.
- Keep browser capability and permission checks inside [src/lib/platform/browser](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/lib/platform/browser).
- Keep UI surfaces focused on display and user actions. Heavy logic belongs in `lib`, `background`, or `offscreen`.

## Testing Layout

- Keep pure unit tests close to their owning module in a sibling `__tests__` directory.
- Use `*.unit.test.ts` for pure logic tests with no browser, storage, or runtime wiring.
- Use `*.contract.test.ts` for protocol, storage shape, route-trace, and schema compatibility tests.
- Use `*.integration.test.ts` for tests that cross two or more boundaries such as messaging, storage, session state, browser APIs, dashboard orchestration, or provider runtime state.
- Use `*.component.test.ts` for Svelte component and UI presenter tests.
- Put cross-boundary integration tests under [src/test/integration](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/test/integration) instead of hiding them in a domain or platform `__tests__` directory.
- Put reusable test data builders under [src/test/factories](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/test/factories) and shared module/browser mocks under [src/test/mocks](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/test/mocks).
- Do not add new large inline fixture objects to individual tests when a focused factory can express the scenario.

## Verification Expectations

Before wrapping up extension code changes, prefer running:

```bash
vp run extension#check
vp run extension#build
```

If you edit a `.svelte` file, also run the Svelte autofixer on the changed file:

```bash
npx @sveltejs/mcp svelte-autofixer /absolute/path/to/file.svelte --svelte-version 5
```

# Coding Conventions

**Analysis Date:** 2026-03-27

## Naming Patterns

**Files:**

- The extension reorganization is already present in the working tree: shared business code lives under `apps/extension/src/lib`, reusable UI under `apps/extension/src/components`, shared styles under `apps/extension/src/assets/styles`, and generic helpers under `apps/extension/src/utils`. The older modules-based app layout is no longer present.
- Shared TypeScript modules use `kebab-case`, for example `apps/extension/src/lib/language/capability-cache.ts`, `apps/extension/src/lib/shared/runtime-summary.ts`, and `apps/extension/src/lib/translation/wasm-nmt-runtime.ts`.
- Svelte components use `PascalCase`, for example `apps/extension/src/components/dashboard/StartupDashboard.svelte` and `apps/extension/src/entrypoints/page-language.content/ui/LanguageSwitcher.svelte`.
- WXT entrypoints use folder-based conventions such as `apps/extension/src/entrypoints/popup/App.svelte`, `apps/extension/src/entrypoints/popup/main.ts`, and `apps/extension/src/entrypoints/page-language.content/index.ts`.
- `index.ts` is used sparingly for barrels or entrypoint roots, such as `apps/extension/src/utils/index.ts` and `apps/extension/src/entrypoints/page-language.content/index.ts`.

**Functions:**

- Functions use `camelCase`, including orchestration helpers like `resolveTranslationProviderRoute`, `switchPageLanguage`, and `getRuntimeSummary`.
- Async functions do not carry an `Async` suffix; the promise return type and `async` keyword are considered enough, for example `getSettings`, `refreshSummary`, and `runTranslationPipeline`.
- UI event handlers use `handleX` names in Svelte components, for example `handleTargetChange`, `handleToggleNativeFirst`, and `handleRevealSwitcher` in `apps/extension/src/components/dashboard/StartupDashboard.svelte`.
- Storage and runtime helpers are verb-first: `get*`, `set*`, `save*`, `update*`, `clear*`, `register*`, `resolve*`, and `run*`.

**Variables:**

- Local variables and parameters use `camelCase`.
- Module constants use `UPPER_SNAKE_CASE`, for example `DEFAULT_SETTINGS` in `apps/extension/src/lib/storage/settings.ts`, `DEFAULT_FALLBACK_LANGUAGE_CODES` in `apps/extension/src/lib/language/orchestrator.ts`, and `REQUIRED_PERMISSIONS` in `apps/extension/wxt.config.ts`.
- Logger instances are usually named `logger`, scoped with `createLogger("scope-name")`, for example in `apps/extension/src/lib/shared/logger.ts` and `apps/extension/src/entrypoints/background.ts`.

**Types:**

- Interfaces and type aliases use `PascalCase` with no `I` prefix, for example `ExtensionSettings`, `TranslationRouteDecision`, and `RuntimeSummary`.
- Literal unions are preferred over enums for states and ids, for example provider ids and message `type` fields in `apps/extension/src/lib/messaging/protocol.ts`.
- Domain payloads are usually modeled as explicit interfaces plus discriminated unions instead of class-heavy designs.

## Code Style

**Formatting:**

- Repo-wide formatting and linting are driven by Vite+ through `vp`, with root settings in `vite.config.ts`.
- TypeScript and Svelte source currently use double quotes, semicolons, and trailing commas in multiline literals and argument lists, for example `apps/extension/src/lib/translation/router.ts` and `apps/extension/src/components/dashboard/StartupDashboard.svelte`.
- Indentation is 2 spaces in both `.ts` and `.svelte` files.
- Inline comments are rare and normally explain constraints or compatibility notes, not obvious control flow.

**Linting:**

- The root `vite.config.ts` configures staged fixes with `vp check --fix` and enables type-aware linting via `lint: { options: { typeAware: true, typeCheck: true } }`.
- Project-wide checks should go through `vp check` or `vp lint`; extension-specific type validation goes through `vp run extension#check`.
- There is no standalone ESLint or Prettier config checked in; the repo relies on Vite+ defaults plus package scripts.

## Import Organization

**Order:**

1. External packages such as `"svelte"`, `"wxt/utils/content-script-ui/shadow-root"`, or `"vite-plus"`
2. Extension shared modules via the `~/*` alias
3. Relative imports for entrypoint-local files such as `./App.svelte`, `./style.css`, or `./ui/LanguageSwitcher.svelte`

**Grouping:**

- Imports are grouped by role more than strict alphabetization. Related internal imports are often kept together even when not perfectly sorted.
- Type imports may appear as standalone `import type` lines or inline `type` specifiers inside value imports, as seen in `apps/extension/src/lib/language/orchestrator.ts` and `apps/extension/src/lib/translation/router.ts`.
- Side-effect CSS imports stay near the top of entrypoint files, for example `apps/extension/src/entrypoints/options/main.ts` and `apps/extension/src/entrypoints/page-language.content/index.ts`.

**Path Aliases:**

- `apps/extension/tsconfig.json` maps `~/*` to `./src/*`.
- Shared extension code should use `~/lib/*`, `~/components/*`, and `~/utils` instead of deep relative traversals.
- Entry-point-local composition can keep relative imports inside the same folder tree.
- The website app under `apps/website/src` currently uses plain relative imports only.

## Error Handling

**Patterns:**

- Low-level modules throw `Error` for invariant failures or unsupported operations, for example missing providers in `apps/extension/src/lib/translation/router.ts` and unsupported switch targets in `apps/extension/src/lib/language/switching/query-switcher.ts`.
- Expected runtime outcomes often return structured result objects with `status`, `reason`, `detail`, and related fields instead of throwing, especially in `apps/extension/src/lib/language/orchestrator.ts`, `apps/extension/src/lib/translation/router.ts`, and `apps/extension/src/lib/translation/pipeline.ts`.
- Message boundaries catch failures and convert them into response payloads or logged failures, as in `apps/extension/src/lib/messaging/background-handlers.ts` and `apps/extension/src/lib/messaging/offscreen-handlers.ts`.

**Error Types:**

- `apps/extension/src/lib/shared/errors.ts` defines `ExtensionError` and serialization helpers for cases where errors need to cross boundaries safely.
- Throw when a dependency is missing or an operation is impossible.
- Return status objects when a user-facing flow can degrade gracefully, such as native switching falling back to translation.

## Logging

**Framework:**

- Shared logging lives in `apps/extension/src/lib/shared/logger.ts`.
- Log levels are `debug`, `info`, `warn`, and `error`.

**Patterns:**

- Logs are scope-based and use structured payloads, for example `createLogger("translation-pipeline")` and `createLogger("background-handlers")`.
- Log state transitions, provider selection, and recoverable failures. Pair logs with metrics when the event affects product behavior, as in `apps/extension/src/lib/shared/metrics.ts`.
- Logging is concentrated at runtime, messaging, and provider boundaries, not in pure normalization helpers.

## Comments

**When to Comment:**

- Comment only when the code needs extra intent or compatibility context, for example the host-permission note in `apps/extension/wxt.config.ts` and the legacy-setting notes in `apps/extension/src/lib/storage/settings.ts`.
- Prefer descriptive naming and explicit status objects over explanatory comments.
- Avoid comment noise in straightforward getters, setters, and mapper functions.

**JSDoc/TSDoc:**

- JSDoc/TSDoc is not a dominant pattern in the current codebase.
- Types, names, and discriminated payloads do most of the documentation work.

**TODO Comments:**

- There is no established TODO comment convention in the current source tree.
- Longer-lived design intent is tracked in docs such as `README.md`, `docs/architecture.md`, and `apps/extension/AGENTS.md`.

## Function Design

**Size:**

- Small storage, browser, and utility helpers are preferred when logic is straightforward, for example `apps/extension/src/lib/browser/target.ts` and `apps/extension/src/utils/index.ts`.
- Flow-heavy orchestrators are allowed to be large when they own a complete decision path, for example `apps/extension/src/lib/language/orchestrator.ts` and `apps/extension/src/lib/shared/runtime-summary.ts`, but they still extract helpers for repeated logic.

**Parameters:**

- Use explicit typed parameters and default values instead of configuration hidden in globals.
- When a function needs multiple related knobs, object parameters are common, especially for provider and result payloads.

**Return Values:**

- Guard clauses and early returns are common.
- Functions tend to return explicit typed objects or promises rather than implicit `undefined`.

## Module Design

**Exports:**

- Named exports are preferred for shared modules in `apps/extension/src/lib` and `apps/extension/src/utils`.
- Default exports are mostly reserved for app config and WXT/Svelte entrypoint roots, such as `apps/extension/src/app.config.ts`, `apps/extension/src/entrypoints/background.ts`, and `apps/extension/src/entrypoints/popup/main.ts`.

**Barrel Files:**

- Barrel files are minimal. `apps/extension/src/utils/index.ts` is the clearest example.
- Most shared modules are imported directly by file path, which keeps feature boundaries explicit and avoids hidden coupling.

**Current Boundary Shape:**

- WXT entrypoints stay under `apps/extension/src/entrypoints`.
- Shared runtime and domain logic stays under `apps/extension/src/lib`.
- Reusable cross-entrypoint Svelte UI stays under `apps/extension/src/components`.
- Shared processed CSS stays under `apps/extension/src/assets/styles`.
- Generic helpers stay under `apps/extension/src/utils`.

---

_Convention analysis: 2026-03-27_
_Update when patterns change_

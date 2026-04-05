# Coding Conventions

**Analysis Date:** 2026-04-05

## Naming Patterns

**Files:**

- Shared TypeScript modules under `apps/extension/src/lib` use `kebab-case`, for example `apps/extension/src/lib/language/capability-cache.ts`, `apps/extension/src/lib/shared/runtime-summary.ts`, and `apps/extension/src/lib/translation/provider-status.ts`.
- Svelte components use `PascalCase`, including routed dashboard files such as `apps/extension/src/entrypoints/dashboard/routes/DashboardPage.svelte`, onboarding components such as `apps/extension/src/components/onboarding/OnboardShell.svelte`, and content-script UI components such as `apps/extension/src/entrypoints/page-language.content/ui/FloatingLauncher.svelte`.
- WXT entrypoints follow runtime-driven names instead of framework page names: `apps/extension/src/entrypoints/background.ts`, `apps/extension/src/entrypoints/offscreen/main.ts`, `apps/extension/src/entrypoints/dashboard/main.ts`, and `apps/extension/src/entrypoints/page-language.content/index.ts`.
- `index.ts` is used mainly as a barrel for UI primitives, for example `apps/extension/src/components/ui/button/index.ts`, `apps/extension/src/components/ui/dialog/index.ts`, and `apps/extension/src/components/ui/index.ts`.

**Functions:**

- Functions use `camelCase`, including orchestration helpers such as `switchPageLanguage`, `buildProviderPriority`, `openOrFocusDashboardPage`, and `registerBackgroundHandlers`.
- Async functions generally do not carry an `Async` suffix; the code relies on `async` and return types instead, for example `getSettings`, `loadThemePreference`, `prepareCompactState`, and `resolveCurrentMode`.
- UI and event wiring use verb-first handler names like `handleThemePreferenceChange`, `handleStorageChange`, and `handleMediaQueryChange`.
- Factory and normalization helpers commonly use `create*`, `build*`, `resolve*`, `normalize*`, `get*`, and `set*` prefixes.

**Variables:**

- Local variables and parameters use `camelCase`.
- Module-level constants use `UPPER_SNAKE_CASE`, for example `REQUIRED_PERMISSIONS` in `apps/extension/wxt.config.ts`, `DEFAULT_FALLBACK_LANGUAGE_CODES` in `apps/extension/src/lib/language/orchestrator.ts`, and `DEFAULT_SETTINGS` in `apps/extension/src/lib/storage/settings.ts`.
- Logger instances are consistently named `logger` and created with scoped names via `createLogger("scope")`, as in `apps/extension/src/entrypoints/background.ts` and `apps/extension/src/lib/language/orchestrator.ts`.
- Svelte local state in Svelte 5 files still uses normal `camelCase` identifiers even when declared through runes like `$state` and `$derived`, for example `route`, `themePreference`, and `pageTitle` in `apps/extension/src/entrypoints/dashboard/App.svelte`.

**Types:**

- Interfaces and type aliases use `PascalCase` with no `I` prefix, for example `ExtensionSettings`, `TranslationRouteDecision`, `SerializedExtensionError`, and `DashboardPageRoute`.
- Literal unions are preferred over enums for ids and state machines, for example `ExtensionMessage["type"]`, `ThemePreference`, `StartupMode`, and `ExtensionErrorKind`.
- Domain-specific payloads are expressed as explicit interfaces and discriminated unions rather than classes; `ExtensionError` is the main intentional class-based exception in `apps/extension/src/lib/shared/errors.ts`.

## Code Style

**Formatting:**

- Repo formatting and linting are driven through Vite+ using `vp`, with root behavior configured in `vite.config.ts`.
- TypeScript source is consistently semicolon-terminated and currently prefers double quotes, as seen across `apps/extension/src/lib/**/*`, `apps/extension/src/entrypoints/**/*`, and root config files.
- Indentation is mostly 2 spaces in first-party `.ts` and `.svelte` files, but generated or imported UI primitive files under `apps/extension/src/components/ui/**/*` can retain tab indentation from upstream scaffolding, for example `apps/extension/src/components/ui/tabs/tabs-list.svelte`.
- Inline comments are rare and usually justify platform constraints or backward-compatibility decisions, not obvious control flow, for example the host-permission note in `apps/extension/wxt.config.ts` and legacy-setting notes in `apps/extension/src/lib/storage/settings.ts`.

**Linting:**

- The root `vite.config.ts` enables staged autofixes with `vp check --fix` and turns on type-aware linting via `lint: { options: { typeAware: true, typeCheck: true } }`.
- Project-wide validation is expected to go through `vp check`; extension-specific type and Svelte validation goes through `vp run extension#check`.
- There is no checked-in ESLint or Prettier config. The project relies on Vite+ wrappers plus targeted inline suppressions where needed, such as `// eslint-disable-next-line @typescript-eslint/no-explicit-any` in `apps/extension/src/lib/utils.ts`.

## Import Organization

**Order:**

1. External packages such as `"svelte"`, `"bits-ui"`, `"clsx"`, or WXT helpers
2. Internal shared modules through the `~/*` alias
3. Relative imports for entrypoint-local assets and components such as `./App.svelte` or `./style.css`
4. Type-only imports are split out with `import type` or mixed inline when that keeps related symbols together

**Grouping:**

- Imports are grouped by source role with blank lines between major groups instead of strict alphabetization.
- CSS side-effect imports are kept near the top of entrypoints, for example `apps/extension/src/entrypoints/dashboard/main.ts`, `apps/extension/src/entrypoints/offscreen/main.ts`, and `apps/extension/src/entrypoints/page-language.content/index.ts`.
- Type imports appear both as standalone blocks and inline specifiers depending on readability, for example `apps/extension/src/lib/translation/router.ts` and `apps/extension/src/lib/messaging/protocol.ts`.

**Path Aliases:**

- `apps/extension/tsconfig.json` maps `~/*` to `./src/*`, plus narrower aliases for `~/lib`, `~/components`, and `~/hooks`.
- Shared extension code consistently imports through `~/lib/*`, `~/components/*`, and `~/assets/*` instead of deep relative traversals.
- Entry-point-local composition stays relative inside the same folder tree, especially under `apps/extension/src/entrypoints/dashboard` and `apps/extension/src/entrypoints/page-language.content`.
- The website app under `apps/website/src` uses plain relative imports only and does not share the extension aliasing setup.

## Error Handling

**Patterns:**

- Low-level modules throw for invariant failures or unsupported execution states, while user-facing workflows often return typed status objects for recoverable outcomes.
- Runtime flows prefer explicit result payloads with `status`, `reason`, `detail`, `attempts`, or `verification` fields, as seen in `apps/extension/src/lib/language/orchestrator.ts`, `apps/extension/src/lib/translation/router.ts`, and `apps/extension/src/lib/translation/pipeline.ts`.
- Messaging boundaries normalize failures into typed responses or serialized errors instead of letting raw exceptions cross browser-context boundaries, especially in `apps/extension/src/lib/messaging/background-handlers.ts`, `apps/extension/src/lib/messaging/content-handlers.ts`, and `apps/extension/src/lib/messaging/offscreen-handlers.ts`.

**Error Types:**

- `apps/extension/src/lib/shared/errors.ts` defines `ExtensionError`, `SerializedExtensionError`, and helpers for converting unknown errors into safe transport payloads.
- Throw when a dependency or runtime requirement is missing, such as provider availability or unsupported browser capability.
- Return structured failure objects when the product can degrade gracefully, such as native switching falling back to translation or provider selection moving through ranked candidates.

## Logging

**Framework:**

- Shared logging is implemented in `apps/extension/src/lib/shared/logger.ts`.
- Log levels are `debug`, `info`, `warn`, and `error`.

**Patterns:**

- Logging is scope-based through `createLogger("scope")`, producing console output and persisting recent events through storage-backed runtime logs.
- Log payloads are structured objects rather than interpolated strings, for example installation metadata in `apps/extension/src/entrypoints/background.ts` and content-sync failures in `apps/extension/src/entrypoints/page-language.content/index.ts`.
- Logs cluster around runtime boundaries, provider orchestration, browser APIs, and messaging flows; pure normalization helpers and simple utilities generally stay log-free.

## Comments

**When to Comment:**

- Comments explain why a platform or compatibility rule exists, not what a line of code does.
- Longer comments are reserved for permissions, runtime constraints, migration compatibility, or extension-platform caveats.
- Straightforward getters, setters, mapping helpers, and UI markup generally remain uncommented.

**JSDoc/TSDoc:**

- JSDoc/TSDoc is not an established pattern in the active source tree.
- The codebase leans on TypeScript types, literal unions, and descriptive naming instead of verbose API documentation blocks.

**TODO Comments:**

- There is no strong in-source TODO convention in the checked-in code.
- Ongoing intent and workflow notes are tracked more often in `README.md`, `.planning/*`, and the repo-specific `AGENTS.md` files than in inline TODOs.

## Function Design

**Size:**

- Small focused helpers are common in storage, browser, normalization, and utility modules such as `apps/extension/src/lib/browser/target.ts`, `apps/extension/src/lib/storage/local.ts`, and `apps/extension/src/utils/index.ts`.
- Larger orchestrators are accepted when they own an end-to-end decision flow, especially `apps/extension/src/lib/language/orchestrator.ts`, `apps/extension/src/lib/shared/runtime-summary.ts`, and `apps/extension/src/lib/shared/app-settings-summary.ts`.

**Parameters:**

- Narrow functions often take explicit positional parameters.
- When several related knobs must travel together, the code prefers typed object parameters, for example provider contexts, route payloads, and message payload interfaces.
- Optional behavior is usually controlled through booleans or small option objects rather than overloaded signatures.

**Return Values:**

- Guard clauses and early returns are common.
- Shared logic favors explicit typed objects and `Promise<...>` return shapes over implicit `undefined`.
- Many workflows preserve rich decision context in return values instead of collapsing everything to booleans.

## Module Design

**Exports:**

- Named exports are preferred across shared modules in `apps/extension/src/lib`, `apps/extension/src/components/ui`, and `apps/extension/src/utils`.
- Default exports are mainly reserved for Svelte components, WXT config roots, and app bootstraps such as `apps/extension/wxt.config.ts`, `apps/extension/src/app.config.ts`, and entrypoint `main.ts` modules.
- Svelte primitive packages commonly use an `index.ts` barrel plus direct component files underneath `apps/extension/src/components/ui/*`.

**Barrel Files:**

- Barrel files are used intentionally around component families and a few small shared surfaces, not as a blanket pattern across the repo.
- Shared business logic modules are usually imported directly by file path, which keeps boundaries explicit and reduces hidden coupling.
- The most extensive barrel usage is in `apps/extension/src/components/ui/**/*/index.ts`; business-domain folders under `apps/extension/src/lib` mostly avoid barrels.

---

_Convention analysis: 2026-04-05_
_Update when patterns change_

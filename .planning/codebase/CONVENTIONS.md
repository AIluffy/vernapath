# Coding Conventions

**Analysis Date:** 2026-03-27

## Naming Patterns

**Files:**

- `kebab-case` for most TypeScript modules, for example `mode-manager.ts`, `background-handlers.ts`, and `recipe-cache.ts`
- `App.svelte` + `main.ts` pairing inside UI entry folders such as `apps/extension/src/entrypoints/popup/`
- Config files follow ecosystem defaults: `wxt.config.ts`, `tailwind.config.js`, `postcss.config.js`

**Functions:**

- `camelCase` throughout runtime modules, for example `resolveLanguageEntries`, `runTranslationPipeline`, and `recordRuntimeFailure`
- Verb-first helpers are common (`getSettings`, `updateSettings`, `ensureOffscreenDocument`, `registerBackgroundHandlers`)
- Event-style handlers typically read as action names rather than `handleX` in infrastructure modules

**Variables:**

- `camelCase` for local bindings and exported constants
- `UPPER_SNAKE_CASE` for module-level constants such as `DEFAULT_FALLBACK_LANGUAGE_CODES`, `DEFAULT_SETTINGS`, and `STORAGE_KEYS`
- No underscore prefix convention was observed

**Types:**

- `PascalCase` for interfaces, type aliases, and discriminated message payloads
- No `I` prefix for interfaces
- Literal-union string types are preferred over enums in the inspected runtime code

## Code Style

**Formatting:**

- Double quotes are the dominant string quote style in inspected source files
- Semicolons are consistently used
- Trailing commas and multiline object formatting follow an autoformatter, likely via `vp fmt`
- TypeScript code tends to prefer explicit type imports and narrow exported types

**Linting:**

- Root workflow expects `vp check` and type-aware linting via `vite.config.ts`
- Extension-specific validation relies on `vp run extension#check`
- Existing repo state suggests formatting is enforced globally, including `.codex/agents/*`

## Import Organization

**Order:**

1. External packages (`svelte`, `wxt`, etc.)
2. Internal aliased modules via `~/*`
3. Relative imports for same-entrypoint UI files (`./App.svelte`, `./style.css`)

**Grouping:**

- Imports are usually grouped with aliased internal imports together
- Type-only imports are used where helpful but not mechanically separated in every file

**Path Aliases:**

- `~/*` is the extension's standard alias and maps to `apps/extension/src/*`
- Extension-specific instructions explicitly discourage mixing deep relative paths with `~/*` inside `src/modules/*`

## Error Handling

**Patterns:**

- Messaging boundaries convert thrown errors into typed response objects, especially in `apps/extension/src/modules/messaging/background-handlers.ts`
- Lower-level modules usually throw plain `Error` or let promise rejection propagate
- Runtime degradation is handled behaviorally through `apps/extension/src/modules/runtime/mode-manager.ts`, not just exception propagation

**Error Types:**

- Custom typed result objects are preferred for domain outcomes (`NativeSwitchAttemptResult`, translation/provider status payloads)
- Plain string reasons are commonly attached to failures for diagnostics

## Logging

**Framework:**

- Lightweight custom logger from `apps/extension/src/modules/shared/logger.ts`
- Backed by `console.debug/info/warn/error` plus mirrored persistence into browser storage

**Patterns:**

- Log scope names are explicit (`createLogger("background")`, `createLogger("translation-pipeline")`)
- Logging is used for state transitions and failure context, not just ad-hoc debugging

## Comments

**When to Comment:**

- Comments are used sparingly and mostly explain intent or guardrails, such as permission rationale in `apps/extension/wxt.config.ts`
- Code generally relies on descriptive names instead of dense inline commentary

**JSDoc/TSDoc:**

- No heavy JSDoc convention was observed in the runtime modules inspected

**TODO Comments:**

- No active `TODO`, `FIXME`, or `HACK` comments were found in the inspected app source

## Function Design

**Size:**

- Public orchestration functions can be medium-to-large when they coordinate async flows, for example `runTranslationPipeline` and `switchPageLanguage`
- Supporting helpers are extracted when flows branch meaningfully

**Parameters:**

- Object parameters are used when context is richer or extensible
- Simpler helpers still prefer positional arguments

**Return Values:**

- Explicit return objects are common for stateful/domain actions
- Early returns are used heavily for guard clauses and unsupported states

## Module Design

**Exports:**

- Named exports dominate TypeScript modules
- Default exports appear for Svelte components and some config objects such as `appConfig`

**Barrel Files:**

- The codebase does not lean heavily on barrel files; modules are imported directly from their source paths
- This keeps boundaries explicit but can make refactors noisier

---

_Convention analysis: 2026-03-27_
_Update when patterns change_

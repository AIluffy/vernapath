# Coding Conventions

**Analysis Date:** 2026-03-27

## Naming Patterns

**Files**

- `kebab-case` is the dominant module naming style under [apps/extension/src/modules](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/modules), for example `mode-manager.ts`, `runtime-summary.ts`, and `webllm-runtime.ts`
- Entry-point folders use the WXT pairing pattern, for example [apps/extension/src/entrypoints/popup/App.svelte](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/entrypoints/popup/App.svelte) with [apps/extension/src/entrypoints/popup/main.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/entrypoints/popup/main.ts)
- Config files follow tool defaults, such as [apps/extension/wxt.config.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/wxt.config.ts), [apps/extension/tailwind.config.js](/Users/zhangxueai/Projects/idea/translate/apps/extension/tailwind.config.js), and [apps/extension/tsconfig.json](/Users/zhangxueai/Projects/idea/translate/apps/extension/tsconfig.json)

**Functions**

- `camelCase` is used throughout runtime, router, and storage helpers, for example `resolveTranslationProviderRoute`, `getRuntimeSummary`, and `setPreferredFallbackProvider`
- Verb-first helper names are preferred for lifecycle and orchestration functions, such as `getSettings`, `updateSettings`, `registerOffscreenHandlers`, and `ensureWebLlmInitialized`
- Event-style handlers often read like actions, especially in messaging and runtime entrypoints

**Types**

- `PascalCase` is used for interfaces, type aliases, and discriminated payloads
- Literal unions are preferred over enums, especially for provider ids, provider states, and message types
- `AiProviderId`, `TranslationProviderId`, and `RuntimeMode` are representative examples of the current type style

## Import Conventions

**Path Aliases**

- `~/*` is the standard alias inside [apps/extension/src](/Users/zhangxueai/Projects/idea/translate/apps/extension/src)
- Extension modules should prefer `~/*` over deep relative paths when importing across feature boundaries
- Local entry-point composition can keep relative imports such as `./App.svelte` or `./ui/StatusBadge.svelte`

**Ordering**

1. External packages
2. Internal aliased modules via `~/*`
3. Relative imports for local entry-point wiring

**Type Imports**

- Type-only imports are used where they improve readability or avoid runtime coupling
- The codebase does not enforce a rigid split between type and value imports, but the newer AI modules and messaging payloads tend to keep them separate when practical

## Module Boundaries

**Current layering**

- [apps/extension/src/modules/language/orchestrator.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/modules/language/orchestrator.ts) and [apps/extension/src/modules/language/resolver.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/modules/language/resolver.ts) own the Native First product flow
- [apps/extension/src/modules/translation/router.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/modules/translation/router.ts) owns fallback provider selection
- [apps/extension/src/modules/ai/facade.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/modules/ai/facade.ts) and [apps/extension/src/modules/ai/registry.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/modules/ai/registry.ts) own AI provider dispatch
- [apps/extension/src/modules/ai/use-cases/translation.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/modules/ai/use-cases/translation.ts) and [apps/extension/src/modules/ai/use-cases/llm-detection.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/modules/ai/use-cases/llm-detection.ts) translate product needs into AI calls
- [apps/extension/src/modules/ai/runtime/webllm-runtime.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/modules/ai/runtime/webllm-runtime.ts) owns WebLLM lifecycle and warmup state

**Boundary rules**

- UI files in [apps/extension/src/modules/ui](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/modules/ui) should stay presentation-focused and delegate state logic to modules
- Messaging handlers in [apps/extension/src/modules/messaging](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/modules/messaging) should translate transport payloads into module calls, not reimplement business policy
- Storage code in [apps/extension/src/modules/storage](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/modules/storage) is the canonical place for persisted extension state and settings normalization

## Error Handling

**Patterns**

- Lower-level modules generally throw plain `Error` instances with actionable messages
- Messaging boundaries convert thrown errors into typed response objects in [apps/extension/src/modules/messaging/protocol.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/modules/messaging/protocol.ts)
- Fallback flows prefer early returns and explicit reason strings over nested exception handling

**Stateful failures**

- Provider readiness and runtime state are modeled through status objects rather than exceptions alone
- Current provider state flows through [apps/extension/src/modules/ai/types.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/modules/ai/types.ts) and [apps/extension/src/modules/translation/providers/base.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/modules/translation/providers/base.ts)

## Logging

**Framework**

- Logging uses [apps/extension/src/modules/shared/logger.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/modules/shared/logger.ts)
- Log scopes are explicit and domain-oriented, such as `translation-pipeline`, `runtime-summary`, and `offscreen-handlers`

**Usage**

- Logs are used to explain state transitions, route selection, and recoverable failures
- Performance and cache paths tend to emit metrics in addition to logs

## Storage and State

**Settings**

- Canonical settings live in [apps/extension/src/modules/storage/settings.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/modules/storage/settings.ts)
- Storage normalization is used to keep legacy values readable while runtime code works with a smaller canonical surface

**Runtime state**

- Extension runtime snapshots live in [apps/extension/src/modules/storage/state.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/modules/storage/state.ts)
- Cached capability, recipe, and translation state are managed separately so they can be reset independently

## Comments

**When to comment**

- Comments are sparse and usually describe guardrails, protocol intent, or behavior that is hard to infer from names alone
- The codebase generally prefers descriptive naming over heavy inline explanation

**Documenting intent**

- Product-level guardrails are documented in [apps/extension/AGENTS.md](/Users/zhangxueai/Projects/idea/translate/apps/extension/AGENTS.md)
- Repository-level flow and architecture notes live in [docs/architecture.md](/Users/zhangxueai/Projects/idea/translate/docs/architecture.md) and [README.md](/Users/zhangxueai/Projects/idea/translate/README.md)

## Verification Mindset

- The repo treats `vp run extension#check` and `vp run extension#build` as the practical smoke gate for extension changes
- `apps/extension/package.json` also exposes `check` and `smoke` scripts for local extension validation
- The root [package.json](/Users/zhangxueai/Projects/idea/translate/package.json) includes a broader `ready` script that chains formatting, linting, extension checks, workspace tests, and workspace build

---

_Convention analysis: 2026-03-27_
_Update when patterns change_

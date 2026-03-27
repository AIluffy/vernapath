# Architecture

**Analysis Date:** 2026-03-27

## Pattern Overview

**Overall:** Vite+ monorepo with one primary product app in `apps/extension/` and one small standalone site in `apps/website/`

**Key Characteristics:**

- `apps/extension/` is the real application surface; `apps/website/` is still close to a starter Vite site.
- The extension has already been reorganized around `apps/extension/src/entrypoints/`, `apps/extension/src/lib/`, `apps/extension/src/components/`, `apps/extension/src/assets/styles/`, and `apps/extension/src/utils/`.
- There is no `apps/extension/src/modules/` directory in the current tree; planning should target `src/lib/*` for shared runtime logic.
- Runtime work is split by browser context: background, content script, offscreen document, and Svelte-backed extension pages.
- Product flow stays native-first: detect site capability, try a native switch, verify the outcome, then fall back to translation only when needed.

## Layers

**Workspace / Build Layer:**

- Purpose: Define monorepo boundaries, toolchain defaults, and app-level commands.
- Contains: `package.json`, `pnpm-workspace.yaml`, `vite.config.ts`, app package manifests, WXT and TypeScript config.
- Depends on: Vite+, WXT, TypeScript, Tailwind/PostCSS.
- Used by: Both apps and local development workflows.

**Entrypoint Layer:**

- Purpose: Bootstrap each browser/runtime surface and keep startup code thin.
- Contains: `apps/extension/src/entrypoints/background.ts`, `apps/extension/src/entrypoints/page-language.content/index.ts`, `apps/extension/src/entrypoints/offscreen/main.ts`, `apps/extension/src/entrypoints/popup/main.ts`, `apps/extension/src/entrypoints/options/main.ts`, `apps/extension/src/entrypoints/sidepanel/main.ts`.
- Depends on: `apps/extension/src/lib/messaging/*`, `apps/extension/src/lib/shared/*`, `apps/extension/src/components/*`, and `apps/extension/src/assets/styles/app.css`.
- Used by: WXT runtime wiring from `apps/extension/wxt.config.ts`.

**Presentation Layer:**

- Purpose: Render shared extension UI and keep view composition separate from runtime orchestration.
- Contains: `apps/extension/src/components/dashboard/StartupDashboard.svelte` plus entrypoint-local Svelte files under `apps/extension/src/entrypoints/*`.
- Depends on: Runtime summary and action helpers from `apps/extension/src/lib/shared/runtime-summary.ts`.
- Used by: `popup`, `options`, `sidepanel`, and the content-script UI in `apps/extension/src/entrypoints/page-language.content/ui/*`.

**Domain Services Layer:**

- Purpose: Hold the shared extension behavior that must work across multiple browser contexts.
- Contains: `apps/extension/src/lib/language/*`, `apps/extension/src/lib/translation/*`, `apps/extension/src/lib/ai/*`, `apps/extension/src/lib/browser/*`, `apps/extension/src/lib/messaging/*`, `apps/extension/src/lib/runtime/*`, `apps/extension/src/lib/storage/*`, and `apps/extension/src/lib/shared/*`.
- Depends on: Browser APIs, storage, provider runtimes, and utility helpers.
- Used by: All extension entrypoints.

**Support Layer:**

- Purpose: Provide cross-cutting helpers and shared styling outside the domain folders.
- Contains: `apps/extension/src/utils/index.ts`, `apps/extension/src/assets/styles/app.css`, and `apps/extension/src/app.config.ts`.
- Depends on: Minimal browser/runtime assumptions.
- Used by: Shared services and UI surfaces.

## Data Flow

**Language Resolve Flow:**

1. A UI surface or extension page triggers a typed RPC call through `apps/extension/src/lib/messaging/rpc.ts`.
2. Background routes `language.resolve` requests back into the active tab.
3. Content-side handlers in `apps/extension/src/lib/messaging/content-handlers.ts` resolve the current site capability via `apps/extension/src/lib/language/resolver.ts`.
4. Resolver/orchestrator code combines detection probes, normalization, cache state, and optional LLM-assisted inference from `apps/extension/src/lib/language/inference/*`.
5. The result is returned as typed protocol payloads from `apps/extension/src/lib/messaging/protocol.ts` and can be cached in runtime/session storage.

**Native Switch Then Translation Fallback:**

1. Background receives `language.switch` in `apps/extension/src/lib/messaging/background-handlers.ts`.
2. It asks the content script to attempt a local switch through `apps/extension/src/lib/language/orchestrator.ts`.
3. Orchestrator tries DOM, URL, query-param, and `hreflang` strategies from `apps/extension/src/lib/language/switching/*`.
4. If native switching works, background updates session state in `apps/extension/src/lib/runtime/session-state.ts` and reports success.
5. If native switching fails, content-side fallback calls `apps/extension/src/lib/translation/pipeline.ts`, which chooses a provider through `apps/extension/src/lib/translation/router.ts`.

**Provider / Offscreen Flow:**

1. Provider choice is built from settings and runtime mode in `apps/extension/src/lib/translation/router.ts`.
2. AI-backed providers are discovered through `apps/extension/src/lib/ai/registry.ts`; `wasm-nmt` stays in `apps/extension/src/lib/translation/providers/*`.
3. Heavy initialization, warmup, and batch translation can be moved into the offscreen document through `apps/extension/src/lib/messaging/offscreen-handlers.ts` and `apps/extension/src/lib/browser/offscreen.ts`.
4. The pipeline mutates matching page text nodes only after a route is selected and cached translations are checked.

**Dashboard / Settings Flow:**

1. `apps/extension/src/components/dashboard/StartupDashboard.svelte` mounts in popup, options, and sidepanel surfaces.
2. It calls read/write helpers exported from `apps/extension/src/lib/shared/runtime-summary.ts`.
3. That module aggregates settings, provider readiness, cache snapshots, metrics, logs, active-tab capability, and reset actions into a single read model.
4. UI actions write back through storage/runtime modules rather than talking directly to individual providers.

**State Management:**

- Persistent state lives in browser storage through `apps/extension/src/lib/storage/settings.ts` and `apps/extension/src/lib/storage/state.ts`.
- Per-tab operational state lives in `apps/extension/src/lib/runtime/session-state.ts`.
- Capability, recipe, and translation caches are separate subsystems under `apps/extension/src/lib/language/*` and `apps/extension/src/lib/translation/cache.ts`.
- The website app is independent and currently has no shared state with the extension.

## Key Abstractions

**Typed Extension Protocol:**

- Purpose: Standardize cross-context requests and responses between background, content, and offscreen surfaces.
- Examples: `ExtensionMessage`, `ExtensionResponse`, `LanguageResolvePayload`, `OffscreenTaskPayload` in `apps/extension/src/lib/messaging/protocol.ts`.
- Pattern: Discriminated-union message contracts with small RPC helpers.

**Site Language Capability:**

- Purpose: Represent what a page supports natively and how trustworthy that conclusion is.
- Examples: `SiteLanguageCapability`, `ResolvedLanguageEntry`, and resolver/orchestrator code in `apps/extension/src/lib/language/*`.
- Pattern: Domain model passed from detection through switching, messaging, and dashboard summaries.

**Translation Provider Route:**

- Purpose: Decide which fallback engine should handle translation work for the current mode and settings.
- Examples: `resolveTranslationProviderRoute()` in `apps/extension/src/lib/translation/router.ts`, provider adapters in `apps/extension/src/lib/ai/providers/*` and `apps/extension/src/lib/translation/providers/*`.
- Pattern: Ordered provider selection with readiness checks, pair support checks, and retry/fallback traces.

**Runtime Summary:**

- Purpose: Collapse many extension subsystems into one diagnostics/settings view model.
- Examples: `RuntimeSummary`, `ProviderSummary`, and the save/reset helper exports in `apps/extension/src/lib/shared/runtime-summary.ts`.
- Pattern: Read-model facade used by shared dashboard UI.

## Entry Points

**Background Runtime:**

- Location: `apps/extension/src/entrypoints/background.ts`
- Triggers: Extension install lifecycle and runtime messaging.
- Responsibilities: Register background handlers and coordinate end-to-end language operations.

**Content Script:**

- Location: `apps/extension/src/entrypoints/page-language.content/index.ts`
- Triggers: Injection on matching pages.
- Responsibilities: Hydrate caches, resolve page capability, mount the inline switcher UI, and perform local switching/fallback work.

**Offscreen Document:**

- Location: `apps/extension/src/entrypoints/offscreen/main.ts`
- Triggers: Explicit offscreen task requests.
- Responsibilities: Host heavy provider lifecycle and batch translation tasks away from visible UI surfaces.

**Extension Pages:**

- Location: `apps/extension/src/entrypoints/popup/App.svelte`, `apps/extension/src/entrypoints/options/App.svelte`, `apps/extension/src/entrypoints/sidepanel/App.svelte`
- Triggers: User opens the popup, options page, or sidepanel.
- Responsibilities: Reuse `StartupDashboard` with surface-specific framing.

**Website App:**

- Location: `apps/website/src/main.ts`
- Triggers: Vite dev/build for the website app.
- Responsibilities: Render the standalone website; it is not part of the extension runtime.

## Error Handling

**Strategy:** Let subsystem code throw or return domain failures, then normalize them at messaging and dashboard boundaries.

**Patterns:**

- `apps/extension/src/lib/messaging/background-handlers.ts` and `apps/extension/src/lib/messaging/content-handlers.ts` convert thrown errors into typed failure responses.
- `apps/extension/src/lib/translation/pipeline.ts` attempts a fast provider fallback when the first provider fails.
- Provider/offscreen failures are surfaced explicitly by `apps/extension/src/lib/messaging/offscreen-handlers.ts`.
- Runtime mode and session modules record success/failure state so the UI can expose degraded conditions instead of hiding them.

## Cross-Cutting Concerns

**Logging and Metrics:**

- Centralized in `apps/extension/src/lib/shared/logger.ts` and `apps/extension/src/lib/shared/metrics.ts`.

**Configuration:**

- Shared product constants live in `apps/extension/src/app.config.ts`.
- Build/runtime coupling for the source layout lives in `apps/extension/wxt.config.ts`, `apps/extension/tsconfig.json`, and `apps/extension/tailwind.config.js`.

**Imports and Layout Discipline:**

- Shared extension code is expected to use the `~/*` alias rooted at `apps/extension/src/*`.
- Reusable UI belongs in `apps/extension/src/components/*`; business logic belongs in `apps/extension/src/lib/*`; generic helpers belong in `apps/extension/src/utils/index.ts`.

**Browser Compatibility / Permissions:**

- Browser capability and permission logic is isolated under `apps/extension/src/lib/browser/*` rather than spread across UI modules.

---

_Architecture analysis: 2026-03-27_
_Refresh when entrypoint boundaries, provider routing, or shared source layout change_

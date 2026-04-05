# Architecture

**Analysis Date:** 2026-04-05

## Pattern Overview

**Overall:** Vite+ monorepo with one production browser extension in `apps/extension/` and one separate starter website in `apps/website/`

**Key Characteristics:**

- The extension is the real product and is structured as an MV3 multi-context application: background service worker, content script, offscreen document, and Svelte extension pages.
- Shared business logic now lives under `apps/extension/src/lib/*`; the old `src/modules/*` paths referenced in older docs are no longer the live structure.
- The visible extension UI is dashboard-centric: install and toolbar actions open the `dashboard` entrypoint, while `options` is still declared in the manifest and the content script renders its own in-page launcher.
- Product flow remains `Native First`: resolve native language capability, attempt native switching, verify results, then fall back to translation only if needed.
- Translation fallback is policy-driven rather than provider-hardcoded: routing considers runtime mode, settings, provider readiness, pair support, and a fast fallback path.

## Layers

**Workspace / Tooling Layer:**

- Purpose: Define the monorepo, command surface, package catalog, and extension build wiring.
- Contains: Root `package.json`, `pnpm-workspace.yaml`, root configs, `apps/extension/package.json`, `apps/extension/wxt.config.ts`, `apps/website/package.json`.
- Depends on: Vite+, WXT, TypeScript, Svelte, Tailwind.
- Used by: Both apps and all local CI-style workflows.

**Runtime Surface Layer:**

- Purpose: Bootstrap each browser execution context and keep context-specific startup thin.
- Contains: `apps/extension/src/entrypoints/background.ts`, `apps/extension/src/entrypoints/page-language.content/index.ts`, `apps/extension/src/entrypoints/offscreen/main.ts`, `apps/extension/src/entrypoints/dashboard/*`, `apps/extension/src/entrypoints/options/*`.
- Depends on: Messaging, browser abstractions, shared state readers, and Svelte components.
- Used by: WXT manifest/runtime wiring.

**Presentation Layer:**

- Purpose: Render extension UI for dashboard pages and the injected page overlay without embedding heavy domain logic into components.
- Contains: `apps/extension/src/entrypoints/dashboard/*`, `apps/extension/src/entrypoints/page-language.content/ui/*`, `apps/extension/src/components/onboarding/*`, `apps/extension/src/components/language/*`, and the large `apps/extension/src/components/ui/*` design system.
- Depends on: `lib/shared/runtime-summary.ts`, storage setters, messaging helpers, and shared styles.
- Used by: Dashboard route pages, onboarding/settings shells, and content-script launchers.

**Domain Services Layer:**

- Purpose: Hold cross-context extension behavior and all substantive product logic.
- Contains: `apps/extension/src/lib/language/*`, `apps/extension/src/lib/translation/*`, `apps/extension/src/lib/ai/*`, `apps/extension/src/lib/messaging/*`, `apps/extension/src/lib/runtime/*`, `apps/extension/src/lib/storage/*`, `apps/extension/src/lib/browser/*`, `apps/extension/src/lib/shared/*`, `apps/extension/src/lib/debug/*`.
- Depends on: Browser APIs, storage, provider runtimes, and low-level utilities.
- Used by: Every extension entrypoint.

**Support Layer:**

- Purpose: Provide app-wide constants, utilities, hooks, and styling that do not define product behavior themselves.
- Contains: `apps/extension/src/app.config.ts`, `apps/extension/src/assets/styles/app.css`, `apps/extension/src/utils/index.ts`, `apps/extension/src/lib/utils.ts`, `apps/extension/src/hooks/is-mobile.svelte.ts`.
- Depends on: Minimal runtime assumptions.
- Used by: UI and domain-service layers.

**Website Layer:**

- Purpose: Keep a standalone Vite site separate from the extension runtime.
- Contains: `apps/website/src/*`.
- Depends on: Vite and plain TypeScript.
- Used by: Root `vp run website#dev`; it does not participate in extension flows.

## Data Flow

**Capability Resolve Flow:**

1. A dashboard action or the content script requests `language.resolve` through `apps/extension/src/lib/messaging/rpc.ts`.
2. Background-side messaging in `apps/extension/src/lib/messaging/background-handlers.ts` resolves the active tab context and dispatches into tab-local runtime helpers.
3. Content handlers call `apps/extension/src/lib/language/resolver.ts`.
4. The resolver consults session state, capability cache, recipe cache, deterministic detectors, and only then LLM-assisted inference under `apps/extension/src/lib/language/inference/*`.
5. The resulting `SiteLanguageCapability` and resolved entries flow back through typed messaging and are exposed to dashboard/content UI.

**Native Switch Then Translation Fallback:**

1. A user picks a target language from the page launcher or dashboard.
2. Background coordinates the request through `apps/extension/src/lib/messaging/tab-language-runtime.ts` and notifies the tab of status changes.
3. Content-side orchestration in `apps/extension/src/lib/language/orchestrator.ts` attempts native switching through DOM, URL, query, and verification helpers in `apps/extension/src/lib/language/switching/*`.
4. If native switching succeeds, session state and diagnostics are updated and the flow ends.
5. If native switching is unavailable or fails, content code calls `apps/extension/src/lib/translation/pipeline.ts` to mutate page text as fallback.

**Translation Provider Flow:**

1. `runTranslationPipeline()` loads settings, current mode, caches, and the candidate provider route.
2. `resolveTranslationProviderRoute()` in `apps/extension/src/lib/translation/router.ts` evaluates provider priority, enablement, readiness, policy gates, and pair support.
3. Cached translations are reused where possible; uncached text is deduplicated before translation.
4. Large batches and heavy providers (`webllm`, `wasm-nmt`, or large text sets) are delegated to the offscreen document through `requestOffscreenTask()`.
5. If the primary provider fails, the pipeline asks the router for a fast fallback route and retries before returning failure.

**Offscreen Runtime Flow:**

1. Background receives an offscreen task request and dispatches it through `apps/extension/src/lib/browser/offscreen.ts`.
2. `apps/extension/src/lib/messaging/offscreen-handlers.ts` handles provider status, provider initialization, WebLLM lifecycle, and translation batch requests.
3. AI providers use the AI registry and WebLLM host helpers; `wasm-nmt` uses its own runtime wrappers.
4. Offscreen results return as typed responses and update runtime status, metrics, and UI summaries.

**Dashboard Summary Flow:**

1. The dashboard Svelte app mounts `apps/extension/src/entrypoints/dashboard/App.svelte`.
2. Dashboard pages read from `apps/extension/src/lib/shared/runtime-summary.ts`.
3. That summary layer aggregates active-tab capability, provider summaries, caches, logs, metrics, release checklist items, browser permissions, and persisted settings.
4. Dashboard interactions write through storage setters and runtime reset helpers rather than manipulating provider implementations directly.

**State Management:**

- Persistent user settings and durable extension state live in `apps/extension/src/lib/storage/settings.ts` and `apps/extension/src/lib/storage/state.ts`.
- Per-tab operational state lives in `apps/extension/src/lib/runtime/session-state.ts`.
- Capability, recipe, and translation caches are separate storage-backed subsystems.
- Runtime mode, provider summaries, and dashboard-target tab context bridge the gap between background-only and page-visible surfaces.
- The website app is isolated and has no shared runtime state with the extension.

## Key Abstractions

**Typed Extension Protocol:**

- Purpose: Define safe cross-context contracts between background, content, dashboard pages, and offscreen runtime.
- Examples: `ExtensionMessage`, `ExtensionResponse`, `LanguageResolvePayload`, `OffscreenTaskPayload` in `apps/extension/src/lib/messaging/protocol.ts`.
- Pattern: Discriminated unions plus thin RPC helpers.

**Site Language Capability:**

- Purpose: Describe whether a site can switch languages natively and how confident the extension is in that judgment.
- Examples: `SiteLanguageCapability`, `ResolvedLanguageEntry`, cache entries, resolver/orchestrator outputs.
- Pattern: Shared domain model used across detection, switching, diagnostics, and UI.

**Translation Route Decision:**

- Purpose: Explain not just which provider was chosen, but why others were skipped or blocked.
- Examples: `TranslationRouteDecision`, `ProviderAttemptTrace`, provider-status helpers in `apps/extension/src/lib/translation/*`.
- Pattern: Traceable routing decision with ranked attempts and explicit reason codes.

**Runtime Summary:**

- Purpose: Present a single read model for dashboard pages and diagnostics.
- Examples: `RuntimeSummary`, provider summary builders, release checklist aggregation.
- Pattern: Aggregation facade over storage, runtime, cache, metrics, and browser capability APIs.

**Provider Runtime Split:**

- Purpose: Separate AI-backed providers from deterministic fallback providers while keeping one routing model.
- Examples: `apps/extension/src/lib/ai/providers/*`, `apps/extension/src/lib/ai/runtime/*`, `apps/extension/src/lib/translation/providers/wasm-nmt*.ts`.
- Pattern: Registry-backed AI providers plus special-case non-AI translation runtime.

## Entry Points

**Background Runtime:**

- Location: `apps/extension/src/entrypoints/background.ts`
- Triggers: Extension install, toolbar click, and runtime messages.
- Responsibilities: Register global handlers, open/focus dashboard routes, capture target tabs, and coordinate extension-wide operations.

**Content Script:**

- Location: `apps/extension/src/entrypoints/page-language.content/index.ts`
- Triggers: Injection on matching pages (`<all_urls>`).
- Responsibilities: Register content handlers, hydrate caches, resolve compact/debug launcher state, mount injected UI, and react to settings changes.

**Offscreen Document:**

- Location: `apps/extension/src/entrypoints/offscreen/main.ts`
- Triggers: Provider lifecycle or translation tasks that background delegates offscreen.
- Responsibilities: Host WebLLM lifecycle, provider warmup/status work, and batched translation.

**Dashboard Page:**

- Location: `apps/extension/src/entrypoints/dashboard/*`
- Triggers: Install flow and toolbar clicks open `dashboard`; internal routing also supports onboarding/settings sections.
- Responsibilities: Provide the main extension control surface for onboarding, settings, provider diagnostics, and current-page runtime state.

**Options Page:**

- Location: `apps/extension/src/entrypoints/options/*`
- Triggers: Browser manifest `options_ui`.
- Responsibilities: Provide an extension-owned page surface; currently secondary to the dashboard-first flow.

**Website App:**

- Location: `apps/website/src/main.ts`
- Triggers: Vite dev/build for the website workspace app.
- Responsibilities: Render a starter website unrelated to extension behavior.

## Error Handling

**Strategy:** Let domain modules fail with descriptive errors, then normalize at messaging, routing, and summary boundaries so UI surfaces can show degraded states instead of crashing silently.

**Patterns:**

- `apps/extension/src/lib/messaging/background-handlers.ts` converts thrown failures into typed `ExtensionResponse` objects.
- `apps/extension/src/lib/translation/pipeline.ts` records provider failure details and performs a fast fallback reroute before surfacing an error.
- `apps/extension/src/lib/messaging/offscreen-handlers.ts` contains provider/task-specific branching and returns typed task results.
- Runtime mode/session helpers record failures and successes so the dashboard can reflect degraded provider or permission states.

## Cross-Cutting Concerns

**Logging and Metrics:**

- Centralized in `apps/extension/src/lib/shared/logger.ts` and `apps/extension/src/lib/shared/metrics.ts`.

**Configuration and Policy:**

- Product constants live in `apps/extension/src/app.config.ts`.
- Runtime feature gates and policy toggles live across `apps/extension/src/lib/runtime/feature-flags.ts` and storage-backed settings.
- Build/path coupling lives in `apps/extension/wxt.config.ts`, `apps/extension/tsconfig.json`, and `apps/extension/tailwind.config.js`.

**Imports and Layout Discipline:**

- Shared extension code uses the `~/*` alias rooted at `apps/extension/src/*`.
- Business logic belongs in `src/lib/*`; reusable UI belongs in `src/components/*`; entrypoint folders keep surface-specific composition only.

**Browser Permissions and Compatibility:**

- Permission checks, active-tab logic, offscreen lifecycle, and target-browser capability summaries are isolated under `apps/extension/src/lib/browser/*`.
- The extension currently requests broad host access and injects a lightweight content surface broadly so it can decide native-first behavior per page.

---

_Architecture analysis: 2026-04-05_
_Refresh when runtime surfaces, routing policy, or shared source layout changes_

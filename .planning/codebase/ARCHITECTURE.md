# Architecture

**Analysis Date:** 2026-03-27

## Pattern Overview

**Overall:** WXT-based browser extension with a Native First product flow, domain modules for behavior, and a dedicated AI access layer for fallback and enhancement only

**Key Characteristics:**

- Core product logic lives in `apps/extension/src/modules/*`; entrypoints are thin bootstraps around those modules
- The primary user path remains `resolve site capability -> native switch -> verify -> translation fallback`
- AI is now a separate access layer under `apps/extension/src/modules/ai/*`, not the main orchestrator
- `wasm-nmt` remains a deterministic non-AI fallback in `apps/extension/src/modules/translation/providers/wasm-nmt.ts`
- `apps/website/` is a separate Vite app and does not participate in the extension runtime

## Layers

**Entrypoint Layer**

- Purpose: Register browser/runtime entrypoints and mount UI surfaces
- Locations: `apps/extension/src/entrypoints/background.ts`, `apps/extension/src/entrypoints/page-language.content/index.ts`, `apps/extension/src/entrypoints/offscreen/main.ts`, `apps/extension/src/entrypoints/popup/main.ts`, `apps/extension/src/entrypoints/options/main.ts`, `apps/extension/src/entrypoints/sidepanel/main.ts`
- Depends on: `apps/extension/src/modules/messaging/*`, `apps/extension/src/modules/ui/*`, and domain modules
- Used by: WXT build/runtime wiring from `apps/extension/wxt.config.ts`

**Product Flow Layer**

- Purpose: Own site capability detection, native switching, fallback selection, cache updates, and runtime coordination
- Locations: `apps/extension/src/modules/language/*`, `apps/extension/src/modules/translation/router.ts`, `apps/extension/src/modules/translation/pipeline.ts`, `apps/extension/src/modules/runtime/*`
- Depends on: browser adapters, storage, messaging, AI facade/use-cases, and `wasm-nmt`
- Used by: background handlers, content script handlers, and diagnostics surfaces

**AI Access Layer**

- Purpose: Provide a unified internal API for enhancement/fallback AI calls without becoming the main product orchestrator
- Locations: `apps/extension/src/modules/ai/facade.ts`, `apps/extension/src/modules/ai/registry.ts`, `apps/extension/src/modules/ai/providers/*`, `apps/extension/src/modules/ai/runtime/*`, `apps/extension/src/modules/ai/use-cases/*`
- Depends on: storage settings, runtime state persistence, browser capability checks, and local endpoints such as Ollama
- Used by: `apps/extension/src/modules/language/inference/llm-detector.ts`, `apps/extension/src/modules/translation/pipeline.ts`, `apps/extension/src/modules/messaging/offscreen-handlers.ts`, and `apps/extension/src/modules/shared/runtime-summary.ts`

**Persistence / Observability Layer**

- Purpose: Persist extension state and expose diagnostics/read models
- Locations: `apps/extension/src/modules/storage/*`, `apps/extension/src/modules/shared/*`
- Depends on: browser storage, metrics/log helpers, runtime summaries, and tab session state
- Used by: popup/options/sidepanel surfaces and background/content flows

## Data Flow

**Language Resolve Flow**

1. A UI surface or background process sends a typed message through `apps/extension/src/modules/messaging/rpc.ts`
2. The content script resolves the active page locally in `apps/extension/src/modules/language/resolver.ts`
3. Resolver consults session state, capability cache, recipe cache, detection heuristics, and optional LLM-assisted detection through `apps/extension/src/modules/ai/use-cases/llm-detection.ts`
4. Results are returned through `apps/extension/src/modules/messaging/protocol.ts`
5. Background/runtime summary persists the result into tab session state for reuse

**Native Switch Then Fallback Flow**

1. Background receives a `language.switch` request in `apps/extension/src/modules/messaging/background-handlers.ts`
2. It asks the content script to attempt native switching through `apps/extension/src/modules/language/orchestrator.ts`
3. The orchestrator tries DOM/url/query/hreflang switch strategies and verifies the outcome in `apps/extension/src/modules/language/switching/*`
4. If native switching succeeds, session state is updated and the active provider remains `native-site-switch`
5. If native switching fails, `apps/extension/src/modules/translation/pipeline.ts` routes to either an AI provider via `apps/extension/src/modules/ai/use-cases/translation.ts` or to `wasm-nmt`

**AI Selection Flow**

1. `apps/extension/src/modules/translation/router.ts` builds provider priority from settings and runtime mode
2. The router queries AI provider state through `apps/extension/src/modules/ai/registry.ts` and AI provider implementations in `apps/extension/src/modules/ai/providers/*`
3. `ollama` and `webllm` are used when they are ready and selected by priority
4. `mock` remains the last deterministic AI fallback
5. `wasm-nmt` is handled separately as the non-AI offline baseline

**Diagnostics Flow**

1. Operational code records logs and metrics through `apps/extension/src/modules/shared/logger.ts` and `apps/extension/src/modules/shared/metrics.ts`
2. State snapshots are stored through `apps/extension/src/modules/storage/state.ts`
3. `apps/extension/src/modules/shared/runtime-summary.ts` aggregates capability, provider, cache, permission, and log data
4. Popup/options/sidepanel surfaces consume the summary for user-facing diagnostics and reset actions

## Key Abstractions

**Site Language Capability**

- Purpose: Represent whether a site supports native switching and how confident the system is
- Examples: `SiteLanguageCapability`, `ResolvedLanguageEntry`, detectors in `apps/extension/src/modules/language/detection/*`
- Pattern: domain model passed across resolver, orchestrator, messaging, and UI

**AI Provider State**

- Purpose: Normalize local AI provider readiness, model metadata, and lifecycle status
- Examples: `AiProviderState`, `AiProviderStatus`, providers in `apps/extension/src/modules/ai/providers/*`
- Pattern: registry + facade + use-case layer, with provider readiness checked before calls

**Runtime Summary**

- Purpose: Aggregate many subsystems into one diagnostics payload
- Examples: provider summaries, cache stats, permission summaries, recent logs
- Pattern: read-model / projection assembled in `apps/extension/src/modules/shared/runtime-summary.ts`

## Entry Points

**Background Runtime**

- Location: `apps/extension/src/entrypoints/background.ts`
- Triggers: extension lifecycle and background messaging
- Responsibilities: register handlers, coordinate end-to-end language operations, update tab session state

**Content Script**

- Location: `apps/extension/src/entrypoints/page-language.content/index.ts`
- Triggers: injected on arbitrary pages via WXT
- Responsibilities: resolve current page language capability, mount inline UI, perform local switching/fallback work

**Offscreen Runtime**

- Location: `apps/extension/src/entrypoints/offscreen/main.ts`
- Triggers: explicit offscreen tasks from background/content flows
- Responsibilities: provider status/init/warmup tasks and batch translation work that should not run inline

**User-Facing Surfaces**

- Location: `apps/extension/src/entrypoints/popup/*`, `apps/extension/src/entrypoints/options/*`, `apps/extension/src/entrypoints/sidepanel/*`
- Triggers: user opens popup/settings/sidepanel
- Responsibilities: present settings, diagnostics, and user-triggered actions

## Error Handling

**Strategy:** Let lower-level operations throw or return failure payloads, then convert them to typed extension responses at messaging boundaries

**Patterns:**

- `apps/extension/src/modules/messaging/background-handlers.ts` converts exceptions into `MessageErrorResponse`
- `apps/extension/src/modules/ai/facade.ts` tries provider fallback and normalizes provider readiness failures
- Runtime mode manager can downgrade mode after repeated failures instead of assuming hard-fail only
- Offscreen handlers surface task failures explicitly when provider actions fail

## Cross-Cutting Concerns

**Logging:**

- Centralized lightweight logger in `apps/extension/src/modules/shared/logger.ts`

**Validation:**

- TypeScript types do most of the enforcement; the current runtime paths rely on typed payloads rather than a separate schema runtime

**Permissions / Browser Compatibility:**

- Abstracted through `apps/extension/src/modules/browser/*`
- Browser-target branching is intentionally kept out of UI components

---

_Architecture analysis: 2026-03-27_
_Refresh when major module boundaries or provider flows change_

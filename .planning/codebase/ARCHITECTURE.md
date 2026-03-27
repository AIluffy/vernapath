# Architecture

**Analysis Date:** 2026-03-27

## Pattern Overview

**Overall:** Monorepo-style Vite+ workspace centered on a browser extension with modular domain services and thin UI entrypoints

**Key Characteristics:**

- Product logic is concentrated in `apps/extension/src/modules/*`, while entrypoints mostly wire UI/runtime surfaces together
- The primary product path is "native site language switching first, translation fallback second"
- Runtime spans multiple browser contexts: content script, background, offscreen, popup/options/sidepanel
- Workspace also contains a small `apps/website` app that is currently a starter scaffold, not an integrated product surface

## Layers

**Entrypoint Layer:**

- Purpose: Register browser/runtime entrypoints and mount UI surfaces
- Contains: background entry, content script, popup, options, sidepanel, offscreen bootstrap
- Location: `apps/extension/src/entrypoints/*`
- Depends on: messaging layer, modules layer, shared UI/styling
- Used by: WXT runtime via `apps/extension/wxt.config.ts`

**Domain Module Layer:**

- Purpose: Hold the extension's real behavior and policies
- Contains: language detection/switching, translation pipeline, runtime mode/session management, browser adapters, storage, messaging, diagnostics
- Location: `apps/extension/src/modules/*`
- Depends on: browser APIs, shared helpers, provider implementations
- Used by: entrypoints and other modules

**Provider / Adapter Layer:**

- Purpose: Abstract external translation/runtime capabilities behind a common interface
- Contains: `ollama`, `webllm`, `wasm-nmt`, and `mock-translation` adapters
- Location: `apps/extension/src/modules/translation/providers/*`
- Depends on: routing decisions, browser/offscreen runtime, local settings
- Used by: `translation/router.ts`, `translation/pipeline.ts`, runtime summary

**Persistence / Observability Layer:**

- Purpose: Persist extension state and expose diagnostics
- Contains: settings/state storage, metrics, recent logs, runtime summary, release checklist
- Location: `apps/extension/src/modules/storage/*` and `apps/extension/src/modules/shared/*`
- Depends on: browser storage and other modules publishing events
- Used by: popup/options/sidepanel and background/content flows

## Data Flow

**Language Resolve Flow:**

1. A UI surface or background process requests language resolution through `apps/extension/src/modules/messaging/rpc.ts`
2. The content script resolves the current page locally using `apps/extension/src/modules/language/resolver.ts`
3. Resolver consults session state, recipe cache, capability cache, heuristic detectors, and optional LLM assist
4. The resulting capability is sent back through typed messaging contracts in `apps/extension/src/modules/messaging/protocol.ts`
5. Background/runtime summary persists the result into tab session state for later reuse

**Native Switch Then Fallback Flow:**

1. Background receives a `language.switch` request in `apps/extension/src/modules/messaging/background-handlers.ts`
2. It asks the content script to attempt native switching through the orchestrator
3. `apps/extension/src/modules/language/orchestrator.ts` iterates DOM/url/query/hreflang switch strategies and verifies the outcome
4. If native switching succeeds, session state is updated and provider remains `native-site-switch`
5. If native switching fails, background triggers translation fallback, which routes to a provider and mutates page text nodes

**Diagnostics Flow:**

1. Operational code records logs and metrics through `apps/extension/src/modules/shared/logger.ts` and `apps/extension/src/modules/shared/metrics.ts`
2. State snapshots are stored through `apps/extension/src/modules/storage/state.ts`
3. `apps/extension/src/modules/shared/runtime-summary.ts` aggregates capabilities, provider statuses, caches, permissions, and logs
4. Options/sidepanel surfaces consume the summary for user-facing diagnostics and reset actions

**State Management:**

- Persistent state is browser-storage based, not server-backed
- Cross-context coordination relies on extension messaging rather than shared in-memory state
- Some transient protection exists in-memory, such as the `inFlightSwitches` map in the orchestrator

## Key Abstractions

**Site Language Capability:**

- Purpose: Represent whether a site supports native switching and how confident the system is
- Examples: `SiteLanguageCapability`, `ResolvedLanguageEntry`, detection probes in `apps/extension/src/modules/language/types.ts`
- Pattern: domain model passed across resolver, orchestrator, messaging, and UI

**Translation Provider Adapter:**

- Purpose: Normalize multiple translation backends under one registry/route contract
- Examples: `ollama`, `wasm-nmt`, `webllm`, `mock-translation`
- Pattern: registry + routing + provider-specific context objects

**Runtime Summary:**

- Purpose: Aggregate many subsystems into one diagnostics payload
- Examples: provider summaries, cache stats, permission summaries, recent logs
- Pattern: read-model / projection assembled in `apps/extension/src/modules/shared/runtime-summary.ts`

## Entry Points

**Background Runtime:**

- Location: `apps/extension/src/entrypoints/background.ts`
- Triggers: extension lifecycle and background messaging
- Responsibilities: register handlers, coordinate end-to-end language operations, update tab session state

**Content Script:**

- Location: `apps/extension/src/entrypoints/page-language.content/index.ts`
- Triggers: injected on arbitrary pages via WXT
- Responsibilities: resolve current page language capability, mount inline UI, perform local switching/fallback work

**User-Facing Surfaces:**

- Location: `apps/extension/src/entrypoints/popup/*`, `apps/extension/src/entrypoints/options/*`, `apps/extension/src/entrypoints/sidepanel/*`
- Triggers: user opens popup/settings/sidepanel
- Responsibilities: present settings, diagnostics, and user-triggered actions

## Error Handling

**Strategy:** Let lower-level operations throw or return failure payloads, then convert them to typed extension responses at messaging boundaries

**Patterns:**

- `background-handlers.ts` converts exceptions into `MessageErrorResponse`
- Runtime mode manager downgrades mode after repeated failures instead of assuming hard-fail only
- Offscreen integration throws on failed task responses but quietly no-ops when offscreen is unsupported

## Cross-Cutting Concerns

**Logging:**

- Centralized lightweight logger in `apps/extension/src/modules/shared/logger.ts`

**Validation:**

- TypeScript types do most of the enforcement; there was no dedicated runtime schema library in the main runtime paths inspected

**Permissions / Browser Compatibility:**

- Abstracted through `apps/extension/src/modules/browser/*`
- Browser-target branching is intentionally kept out of UI components

---

_Architecture analysis: 2026-03-27_
_Update when major patterns change_

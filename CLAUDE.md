# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Page Language Switcher — a Chrome MV3 browser extension (WXT + TypeScript + Svelte 5 + TailwindCSS 4) that prefers a website's native language switcher and only falls back to translation when needed.

**Core design principles:**

- **Native First**: Find and use the site's own multi-language capability before anything else.
- **Translation Fallback**: Translation is always the fallback path, never the primary.
- **LLM as Enhancer**: LLMs supplement heuristic evidence for complex menu recognition; they are never the primary detector.

## Build/Run/Test Commands

The project uses `vp` (Vite+) as the unified toolchain. Always use `vp`, never run pnpm/npm directly.

```bash
vp install                        # Install dependencies
vp run extension#dev              # Dev server (Chrome)
vp run extension#dev:firefox      # Dev server (Firefox)
vp run extension#check            # Type-check + lint (svelte-check)
vp run extension#build            # Production build
vp run extension#zip              # Package for Chrome Web Store
vp run extension#smoke            # Smoke check (check + build)
vp run test -r                    # Run all tests recursively
```

To load the extension in Chrome: open `chrome://extensions`, enable Developer mode, load unpacked from `apps/extension/.output/chrome-mv3`.

If you edit a `.svelte` file, validate it with:

```bash
npx @sveltejs/mcp svelte-autofixer /absolute/path/to/file.svelte --svelte-version 5
```

## Architecture

### Runtime components

- **Content Script** (`entrypoints/page-language.content`) — Injected into pages. DOM scanning, text extraction, floating language UI, translation backfill, MutationObserver for incremental DOM changes.
- **Service Worker** (`entrypoints/background`) — Orchestration brain. Site strategy decisions, cache reads/writes, provider dispatch, tab/page state management.
- **Offscreen** (`entrypoints/offscreen`) — Hosts heavy model runtimes (WebLLM engine) or communicates with local services (Ollama, LM Studio).
- **Dashboard** (`entrypoints/dashboard`) — Tab-based settings, diagnostics, and control UI built with Svelte.

### Source layout (`apps/extension/src/`)

| Directory                           | Purpose                                                                         |
| ----------------------------------- | ------------------------------------------------------------------------------- |
| `lib/domains/language/`             | Native language detection, resolver, orchestrator, switchers, recipe cache      |
| `lib/domains/translation/`          | Translation pipeline, router, cache, DOM extraction/backfill, provider adapters |
| `lib/domains/translation-runtime/`  | Shared provider types, meta, status, registry abstractions                      |
| `lib/domains/ai/`                   | AI provider registry, dispatcher, runtime host, LLM use cases                   |
| `lib/domains/settings/`             | Settings persistence and domain logic                                           |
| `lib/platform/browser/`             | Browser capability abstraction, permissions, tabs, offscreen helpers            |
| `lib/platform/messaging/`           | Typed message protocols between content/background/offscreen and RPC handlers   |
| `lib/platform/runtime/`             | Tab session state, mode manager, reset manager, dashboard target, feature flags |
| `lib/platform/storage/`             | Settings, persistent state, cache snapshots                                     |
| `lib/support/shared/`               | Logger, metrics, errors, theme                                                  |
| `lib/support/diagnostics/`          | Debug panel, diagnostics contracts, log filtering                               |
| `lib/support/observability/`        | Provider summaries, runtime summary, release checklist                          |
| `lib/support/execution-providers/`  | AI execution provider types, registry, dispatcher, catalog                      |
| `lib/support/debug/`                | Debug actions                                                                   |
| `components/ui/`                    | Shared base UI components (buttons, toggles, etc.)                              |
| `entrypoints/dashboard/components/` | Dashboard-specific Svelte components                                            |
| `entrypoints/dashboard/lib/`        | Dashboard-specific view-models and page orchestration                           |

### Import conventions

- Use `~/lib/domains/*`, `~/lib/platform/*`, `~/lib/support/*` from shared code.
- Use `~/components/ui/*` for shared UI components.
- Use `~/utils` for generic helpers.
- Feature-local components inside an entrypoint may use relative imports (e.g., `./App.svelte`).
- Do not mix alias and deep relative imports in the same module tree.

### WXT config coupling

If source paths move, update these together: `wxt.config.ts`, `tsconfig.json`, `tailwind.config.js`. The tsconfig maps `~/*` to `./src/*`.

### Operation modes

- `lite` — Most conservative. Native-first, lightweight fallback only.
- `standard` — Default. Native-first, allows local providers in fallback.
- `enhanced` — Aggressively uses WebLLM/WASM-NMT/Ollama.
- `safe` — Recovery mode after consecutive failures.

### Messaging flow

Typed message protocols are defined in `lib/platform/messaging/protocol/` with separate files for `language`, `translation`, `debug`, `offscreen`, and `storage` message types. Background handlers live in `lib/platform/messaging/background/` and are registered via `registerBackgroundHandlers()`.

### Caching layers

1. **Session state** (tab-level, ephemeral) — `lib/platform/runtime/session-state.ts`
2. **Capability cache** (site-level, `chrome.storage.local`) — `lib/domains/language/capability-cache.ts`
3. **Recipe cache** (site adaptation recipes) — `lib/domains/language/recipe-cache.ts`
4. **Translation cache** (text-level dedup) — `lib/domains/translation/cache.ts`

### Key flows

- **Capability resolve**: session → recipe cache → capability cache → heuristic detectors → LLM assist (only when evidence is insufficient).
- **Native switch**: find trigger → expand menu → find target item → click → verify result.
- **Translation fallback**: query cache → router selects provider → batch text → execute → write back cache.
- **Recipe promotion**: heuristic → llm → verified as sites are successfully switched.

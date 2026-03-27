# Technology Stack

**Analysis Date:** 2026-03-27

## Languages

**Primary:**

- TypeScript 5.9 - Main application language across `apps/extension/src/**/*`, `apps/website/src/**/*`, and the workspace configs such as `vite.config.ts`

**Secondary:**

- Svelte 5 component syntax - Used by extension surfaces such as `apps/extension/src/entrypoints/popup/App.svelte`, `apps/extension/src/entrypoints/options/App.svelte`, and `apps/extension/src/entrypoints/sidepanel/App.svelte`
- JavaScript - Small config files where needed, plus the generated browser/build tooling output
- CSS - Extension and website styling, including `apps/extension/src/entrypoints/page-language.content/style.css` and `apps/website/src/style.css`
- Markdown - Product, workflow, and planning docs in `README.md`, `AGENTS.md`, `docs/architecture.md`, and `.planning/codebase/*`

## Runtime

**Environment:**

- Node.js >= 22.12.0 is required by the root `package.json`
- The extension targets Manifest V3 browsers through WXT, with runtime surfaces split across background, content script, popup, options, sidepanel, and offscreen contexts
- The browser UI relies on WebExtension APIs such as `browser.runtime`, `browser.storage.local`, `browser.tabs`, `browser.offscreen`, and `browser.sidePanel`

**Package Manager / Tooling:**

- `pnpm@10.33.0` is pinned in the root `package.json`
- The repository expects Vite+ (`vp`) as the command wrapper for install, dev, lint, check, test, and build tasks
- Workspace composition is driven by `pnpm-workspace.yaml` with `apps/*`, `packages/*`, and `tools/*`

## Frameworks

**Core:**

- WXT 0.20.20 - Browser extension framework used by `apps/extension/wxt.config.ts` and the extension entrypoints
- Svelte 5 - UI framework for popup, options, sidepanel, and content-surface components
- TailwindCSS 3 - Styling layer configured through `apps/extension/tailwind.config.js`
- Vite / Vite+ - Workspace build and dev orchestration via `vite.config.ts` and the `vp` wrapper

**AI / Runtime Layer:**

- Custom AI facade in `apps/extension/src/modules/ai/facade.ts`
- AI provider registry in `apps/extension/src/modules/ai/registry.ts`
- Browser-side runtime state and healthcheck helpers in `apps/extension/src/modules/ai/runtime/*`
- Local translation baseline runtime in `apps/extension/src/modules/translation/providers/wasm-nmt-runtime.ts`

**Validation:**

- `svelte-check` - Primary extension code validation through `apps/extension/package.json`
- TypeScript compiler - Used by `apps/website/package.json` and by the workspace toolchain
- WXT build/zip pipeline - Produces packaged extension artifacts via `vp run extension#build` and `vp run extension#zip`

## Key Dependencies

**Critical:**

- `wxt` - Defines extension entrypoints, manifest generation, and build/runtime behavior
- `@wxt-dev/module-svelte` - Connects Svelte components into the WXT extension build
- `svelte` - Drives UI for popup, options, sidepanel, and page-language content overlays
- `typescript` - Shared type system and compile-time safety for the repo
- `vite-plus` - Unified CLI wrapper for commands and toolchain tasks

**Styling / Tooling:**

- `tailwindcss`, `postcss`, `autoprefixer` - Extension styling pipeline
- `tslib`, `@tsconfig/svelte` - Svelte/TypeScript support packages

## Configuration

**Root:**

- `package.json` - Root scripts, Node engine, and package manager pin
- `tsconfig.json` - Workspace TypeScript baseline
- `vite.config.ts` - Workspace-level Vite+ configuration, staged formatting, and lint defaults
- `pnpm-workspace.yaml` - Workspace package discovery and cataloged dependency versions

**Extension:**

- `apps/extension/package.json` - Extension-specific scripts and dependencies
- `apps/extension/wxt.config.ts` - Manifest MV3 config, permissions, host permissions, and entry surfaces
- `apps/extension/tsconfig.json` - Extension TypeScript settings
- `apps/extension/tailwind.config.js` - Tailwind setup for extension UI

**Website:**

- `apps/website/package.json` - Minimal Vite-based website scaffold
- `apps/website/tsconfig.json` - Website TypeScript settings

**Runtime settings:**

- Extension settings and state are persisted in `browser.storage.local` via `apps/extension/src/modules/storage/settings.ts` and `apps/extension/src/modules/storage/state.ts`
- Local provider knobs include `ollamaBaseUrl`, `preferredWebllmModel`, and provider enablement flags
- No checked-in `.env` files or secret-management layer were found

## Platform Requirements

**Development:**

- Any modern Node.js environment should work; the repo is not OS-specific
- Chromium-style browser support is the primary target for extension development
- Offscreen support depends on the browser exposing `chrome.offscreen` / `browser.offscreen`

**Production:**

- The main deliverable is a packaged browser extension artifact built by WXT
- `apps/website` exists as a separate Vite app but is currently a lightweight scaffold, not the main product surface

---

_Stack analysis: 2026-03-27_
_Refresh after AI facade and provider-layer refactor_

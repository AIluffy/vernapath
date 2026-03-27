# Technology Stack

**Analysis Date:** 2026-03-27

## Languages

**Primary:**

- TypeScript 5.9 - Primary application language across the workspace, including `apps/extension/src/**/*` and `apps/website/src/*`

**Secondary:**

- JavaScript - Config files such as `apps/extension/postcss.config.js` and `apps/extension/tailwind.config.js`
- Markdown - Product and workflow documentation in `README.md`, `AGENTS.md`, `docs/architecture.md`, and `.codex/get-shit-done/*`
- HTML/CSS - Static entry documents and styles in `apps/website/index.html`, `apps/extension/src/entrypoints/*/index.html`, and Svelte/CSS assets

## Runtime

**Environment:**

- Node.js >= 22.12.0 required by the workspace root `package.json`
- Browser extension runtime targets Manifest V3 browsers through WXT, with explicit Chrome-style permissions in `apps/extension/wxt.config.ts`
- Browser UI/runtime code executes in multiple contexts: background, content script, popup, options, sidepanel, and offscreen

**Package Manager:**

- pnpm 10.33.0 declared via `packageManager` in the root `package.json`
- Dependency and task orchestration are expected to run through Vite+ (`vp`), not raw pnpm/npm commands
- No lockfile was inspected during this pass, but workspace scripts are clearly routed through `vp`

## Frameworks

**Core:**

- WXT 0.20.x - Browser extension framework in `apps/extension/package.json`
- Svelte 5 - UI framework for extension surfaces such as `apps/extension/src/entrypoints/popup/App.svelte`
- TailwindCSS 3 - Styling system for the extension app via `apps/extension/tailwind.config.js`
- Vite / Vite+ - Build and dev orchestration across the repo, configured in `vite.config.ts`

**Testing:**

- No active test runner is wired into source code yet
- `vp test` resolves to the workspace test command, but the repository currently has no `*.test.*` or `*.spec.*` files
- Extension validation is currently type/build oriented via `vp run extension#check` and `vp run extension#build`

**Build/Dev:**

- TypeScript compiler - Type checking for `apps/website` and extension tooling
- `svelte-check` - Primary extension code validation command in `apps/extension/package.json`
- WXT CLI via `vp exec wxt` - Extension dev/build/zip workflow

## Key Dependencies

**Critical:**

- `wxt` - Defines the extension runtime/build system and entrypoint model
- `@wxt-dev/module-svelte` - Connects Svelte to the WXT extension app
- `svelte` - Drives popup/options/sidepanel/content-script UI
- `vite-plus` - Standardized package/task/tool wrapper across the repo
- `typescript` - Shared language and type tooling foundation

**Infrastructure:**

- `tailwindcss`, `postcss`, `autoprefixer` - Extension styling pipeline
- Browser extension APIs (`browser.*`, optional `chrome.offscreen`) - Core runtime infrastructure used directly in `apps/extension/src/modules/browser/*`

## Configuration

**Environment:**

- No checked-in `.env` files were found in this pass
- Runtime settings are persisted in browser local storage through `apps/extension/src/modules/storage/settings.ts`
- Local integration endpoints are configuration-driven, notably `ollamaBaseUrl` defaulting to `http://127.0.0.1:11434`

**Build:**

- Root config: `vite.config.ts`, `tsconfig.json`, `package.json`
- Extension config: `apps/extension/wxt.config.ts`, `apps/extension/tsconfig.json`, `apps/extension/tailwind.config.js`
- Website config: `apps/website/package.json`, `apps/website/tsconfig.json`

## Platform Requirements

**Development:**

- Any platform with modern Node.js should work; no OS-specific code was found
- Browser extension development assumes a Chromium browser for the primary workflow described in `README.md`
- Offscreen-related capabilities depend on target browser support and `chrome.offscreen` availability

**Production:**

- Primary deliverable is a packaged browser extension zip produced by `vp run extension#zip`
- A secondary `apps/website` Vite app exists, but it is currently a starter scaffold rather than the main product surface

---

_Stack analysis: 2026-03-27_
_Update after major dependency changes_

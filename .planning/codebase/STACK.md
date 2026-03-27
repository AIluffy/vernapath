# Technology Stack

**Analysis Date:** 2026-03-27

## Languages

**Primary:**

- TypeScript 5.9.x - Main implementation language across `apps/extension/src/**/*`, `apps/website/src/**/*`, and workspace config such as `vite.config.ts`

**Secondary:**

- Svelte 5 - UI components in `apps/extension/src/components/dashboard/StartupDashboard.svelte` and the extension entrypoints under `apps/extension/src/entrypoints/*/*.svelte`
- JavaScript - Tooling/config files such as `apps/extension/tailwind.config.js` and `apps/extension/postcss.config.js`
- CSS - Shared and entrypoint styling in `apps/extension/src/assets/styles/app.css`, `apps/extension/src/entrypoints/page-language.content/style.css`, and `apps/website/src/style.css`
- Markdown - Repo/product/planning docs such as `README.md`, `AGENTS.md`, `TECH.md`, and `.planning/codebase/*`

## Runtime

**Environment:**

- Node.js `>=22.12.0` - Declared in the root `package.json`
- Manifest V3 browser runtime - Main product target defined in `apps/extension/wxt.config.ts`
- Vite dev server runtime - Used by the small website app in `apps/website`

**Package Manager:**

- `pnpm@10.33.0` - Pinned via `packageManager` in the root `package.json`
- Lockfile: `pnpm-lock.yaml` present
- Workspace layout is declared in `pnpm-workspace.yaml`

## Frameworks

**Core:**

- WXT 0.20.20 - Extension framework and manifest/build driver in `apps/extension/wxt.config.ts`
- Svelte 5.53.7 - UI layer for popup/options/sidepanel/content UI in `apps/extension/src/entrypoints` and `apps/extension/src/components`
- Tailwind CSS 3.4.17 - Utility styling for extension surfaces via `apps/extension/tailwind.config.js`
- Vite+ - Unified toolchain wrapper used from the repo root and package scripts in `package.json`, `apps/extension/package.json`, and `apps/website/package.json`
- Vite - Website dev/build runtime for `apps/website`

**Testing / Validation:**

- `svelte-check` 4.4.4 - Primary extension type/Svelte validation via `apps/extension/package.json`
- TypeScript compiler - Used directly by the website build in `apps/website/package.json`
- No committed repo-local Vitest/Playwright config or test suite was found in the current tree

**Build / Dev:**

- WXT + `@wxt-dev/module-svelte` 2.0.4 - Extension bundling, manifest generation, and Svelte integration
- PostCSS + Autoprefixer - CSS processing for the extension
- Root Vite+ config in `vite.config.ts` enables staged `vp check --fix` and type-aware linting

## Key Dependencies

**Critical:**

- `vite-plus` - Required command wrapper for install, lint, check, test, build, and monorepo task execution
- `wxt` - Defines MV3 extension entrypoints and packaging flow
- `@wxt-dev/module-svelte` - Wires Svelte into WXT
- `svelte` - Component runtime for extension UI
- `typescript` - Shared type system across the repo

**Infrastructure:**

- `tailwindcss` - Extension styling system
- `postcss` and `autoprefixer` - Extension CSS processing
- `@tsconfig/svelte` and `tslib` - Svelte/TypeScript support in the extension app

## Configuration

**Environment:**

- No checked-in `.env*` files or app-level environment-variable contract were found
- Runtime settings are stored in `browser.storage.local` through `apps/extension/src/lib/storage/settings.ts` and `apps/extension/src/lib/storage/state.ts`
- Provider/runtime knobs live in code-backed settings such as `ollamaBaseUrl`, `preferredWebllmModel`, provider enablement flags, and startup mode

**Build:**

- Root toolchain config: `package.json`, `pnpm-workspace.yaml`, `tsconfig.json`, `vite.config.ts`
- Extension build/config: `apps/extension/package.json`, `apps/extension/wxt.config.ts`, `apps/extension/tsconfig.json`, `apps/extension/tailwind.config.js`, `apps/extension/postcss.config.js`
- Website build/config: `apps/website/package.json`, `apps/website/tsconfig.json`
- The extension source reorganization is live: shared code now sits in `apps/extension/src/lib`, `apps/extension/src/components`, `apps/extension/src/assets/styles`, and `apps/extension/src/utils`; `apps/extension/src/modules` does not exist in the current tree

## Platform Requirements

**Development:**

- Modern Node.js environment with the global `vp` CLI available
- Chromium-family browser support is the primary development target because the extension depends on MV3 plus `sidePanel` and offscreen APIs in `apps/extension/wxt.config.ts`
- Firefox build scripts exist in `apps/extension/package.json`, but offscreen/sidepanel capability is browser-dependent at runtime

**Production:**

- Main deliverable is a packaged browser extension built from `apps/extension`
- `apps/website` is a lightweight Vite app scaffold, not the primary shipped product surface

---

_Stack analysis: 2026-03-27_
_Update after toolchain, dependency, or extension runtime changes_

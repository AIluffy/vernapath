# Technology Stack

**Analysis Date:** 2026-04-05

## Languages

**Primary:**

- TypeScript 5.9.3 - Main implementation language across the workspace, including root config, the WXT extension in `apps/extension/src/**/*`, and the Vite website in `apps/website/src/**/*`

**Secondary:**

- Svelte 5.55.0 - Main UI framework for the extension dashboard, onboarding flow, floating page controls, and shared component library under `apps/extension/src/**/*.svelte`
- JavaScript (ES modules) - Tooling and style config files such as `apps/extension/tailwind.config.js`
- CSS - Shared extension styling in `apps/extension/src/assets/styles/app.css`, entrypoint-local styles in `apps/extension/src/entrypoints/page-language.content/style.css`, and website styles in `apps/website/src/style.css`
- HTML - WXT and website entry documents such as `apps/extension/src/entrypoints/*/index.html` and `apps/website/index.html`
- Markdown - Product, planning, and architecture docs such as `README.md`, `TECH.md`, `PRD.md`, and `.planning/codebase/*`

## Runtime

**Environment:**

- Node.js `>=22.12.0` - Declared in the root `package.json`
- Browser extension runtime (Manifest V3) - Primary shipped target via WXT in `apps/extension/wxt.config.ts`
- Chromium browser APIs - Current runtime shape depends on `tabs`, `storage`, `offscreen`, and broad host access; `sidePanel` is probed but not currently declared as a required manifest permission
- Vite browser runtime - Used only by the lightweight `apps/website` app

**Package Manager / Toolchain:**

- Vite+ 0.1.14 - Required top-level workflow wrapper for install, lint, check, test, build, task running, and hook integration
- `pnpm@10.33.0` - Workspace package manager pinned in the root `package.json`
- `pnpm-lock.yaml` - Lockfile present and resolves the current toolchain and app dependencies
- Workspace globs are declared in `pnpm-workspace.yaml` for `apps/*`, `packages/*`, and `tools/*`; the current repo tree only contains populated `apps/*` packages

## Frameworks

**Core Product Frameworks:**

- WXT 0.20.20 - Extension framework, entrypoint orchestration, manifest generation, and packaging flow in `apps/extension`
- `@wxt-dev/module-svelte` 2.0.4 - Svelte integration for WXT
- Svelte 5.55.0 - Extension UI runtime
- Tailwind CSS 4.2.2 via `@tailwindcss/vite` 4.2.2 - Main CSS pipeline for the extension build; an older `tailwind.config.js` remains for shadcn-svelte/component compatibility and content scanning
- Vite 8.x through Vite+ - Website dev/build runtime and shared frontend bundler substrate

**UI / Component Layer:**

- shadcn-svelte registry setup - Confirmed by `apps/extension/components.json`
- Bits UI 2.16.4 - Primitive/component foundation for the extension UI
- Formsnap 2.0.1 and `sveltekit-superforms` 2.30.1 - Form composition utilities present in the extension dependency set
- Paneforge 1.0.2, Vaul Svelte 0.3.2, Embla Carousel Svelte 8.6.0, LayerChart 1.0.13, Mode Watcher 1.1.0, and Lucide Svelte 1.7.0 - Additional UI/runtime utilities used by the shared component set
- `@tanstack/table-core` 8.21.3 - Table model support for dashboard UI data-table components

**AI / Local Inference Layer:**

- `@mlc-ai/web-llm` 0.2.82 - Real WebLLM dependency used by `apps/extension/src/lib/ai/runtime/webllm-engine.ts`
- Ollama HTTP integration - Local service provider accessed directly over fetch from the extension runtime
- In-browser WASM NMT placeholder runtime - Deterministic offline fallback scaffold implemented in `apps/extension/src/lib/translation/providers/wasm-nmt-runtime.ts`

## Build, Lint, and Validation

**Build / Dev:**

- `vp run extension#dev` / `vp exec wxt` - Main extension dev flow
- `vp run extension#build` / `vp exec wxt build` - Extension production build
- `vp run extension#zip` / `vp exec wxt zip` - Extension packaging
- `vp run website#dev` / `vp dev` - Website dev server
- Root `vite.config.ts` configures staged `vp check --fix` hooks plus type-aware linting

**Validation:**

- `svelte-check` 4.4.5 - Primary extension validation command via `vp run extension#check`
- TypeScript compiler (`tsc`) - Website build-time type check in `apps/website/package.json`
- Vite+ lint/check/test commands are part of the repo workflow contract, but no dedicated repo-local Vitest config or committed test suite is present today

## Key Dependencies

**Critical:**

- `vite-plus` - Required wrapper for all normal repo workflows; direct `pnpm`/`npm` usage is explicitly discouraged by repo instructions
- `wxt` and `@wxt-dev/module-svelte` - Required to build and package the browser extension
- `svelte` - Required for extension UI surfaces
- `typescript` - Shared language and type system
- `@mlc-ai/web-llm` - Required for the current WebLLM enhancement runtime path

**Infrastructure / Shared Foundations:**

- `@tailwindcss/vite` and `tailwindcss` - Extension styling pipeline
- `clsx`, `tailwind-merge`, `tailwind-variants`, `tw-animate-css` - Utility styling helpers for the extension component library
- `@internationalized/date` - Date primitives used by the UI dependency stack

## Configuration

**Workspace / Build Configuration:**

- Root: `package.json`, `pnpm-workspace.yaml`, `tsconfig.json`, `vite.config.ts`
- Extension: `apps/extension/package.json`, `apps/extension/wxt.config.ts`, `apps/extension/tsconfig.json`, `apps/extension/tailwind.config.js`, `apps/extension/components.json`
- Website: `apps/website/package.json`, `apps/website/tsconfig.json`, `apps/website/index.html`

**Extension Runtime Configuration:**

- App metadata defaults live in `apps/extension/src/app.config.ts`
- User/runtime settings live in `apps/extension/src/lib/storage/settings.ts`
- Persisted extension state, provider state, logs, metrics, and cache snapshots live behind `apps/extension/src/lib/storage/state.ts`
- Path aliases center on `~/*`, `~/lib/*`, `~/components/*`, and `~/hooks/*`

**Environment Configuration:**

- No checked-in `.env` files or environment-specific config files were found in the current repository tree
- Runtime configuration is local-first and code-backed: base URLs, preferred models, cache policy, startup mode, and provider priority are stored in extension settings rather than process env vars

## Platform Requirements

**Development:**

- Global `vp` CLI available locally
- Modern Node.js runtime matching the root engine constraint
- Chromium-family browser support remains the primary practical target because offscreen documents and WebGPU/WebLLM capability are central to the extension’s enhancement path

**Production:**

- Primary deliverable is the packaged extension from `apps/extension`
- `apps/website` remains a mostly stock Vite starter app and is not the primary product surface

---

_Stack analysis: 2026-04-05_
_Update after toolchain, dependency, or extension runtime changes_

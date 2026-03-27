# Codebase Structure

**Analysis Date:** 2026-03-27

## Directory Layout

```text
translate/
├── .agents/ # Locally installed/shared skills
├── .codex/ # GSD workflows, templates, skills, and agent definitions
├── .planning/ # GSD project state and codebase maps
├── apps/
│   ├── extension/ # Main product: WXT browser extension
│   └── website/ # Secondary Vite app, currently starter scaffold
├── docs/ # Hand-written architecture/product documentation
├── packages/ # Present but currently empty
├── AGENTS.md # Repo-wide workflow/tooling instructions
├── package.json # Workspace manifest and top-level scripts
├── pnpm-workspace.yaml # Workspace package boundaries
├── tsconfig.json # Root TypeScript defaults
├── vite.config.ts # Vite+ root config and staged hooks
└── skills-lock.json # Imported skill source lock metadata
```

## Repository Areas

**`apps/extension/`**

- Purpose: Main browser extension application
- Contains: WXT config, Svelte entrypoints, domain modules, public assets, Tailwind/PostCSS config
- Key files: `apps/extension/wxt.config.ts`, `apps/extension/package.json`, `apps/extension/src/app.config.ts`
- Output: generated `.wxt/` support files and `.output/` build artifacts

**`apps/extension/src/entrypoints/`**

- Purpose: WXT runtime entry surfaces
- Contains: `background.ts`, `offscreen/`, `page-language.content/`, `popup/`, `options/`, `sidepanel/`
- Key files: `apps/extension/src/entrypoints/background.ts`, `apps/extension/src/entrypoints/offscreen/main.ts`, `apps/extension/src/entrypoints/page-language.content/index.ts`
- Structure: one folder per UI/runtime surface, usually with `main.ts`, `App.svelte`, and `index.html`

**`apps/extension/src/modules/`**

- Purpose: Shared product/runtime logic
- Contains: `ai`, `browser`, `language`, `messaging`, `runtime`, `shared`, `storage`, `translation`, `ui`
- Key files: `apps/extension/src/modules/language/orchestrator.ts`, `apps/extension/src/modules/translation/router.ts`, `apps/extension/src/modules/translation/pipeline.ts`, `apps/extension/src/modules/ai/facade.ts`, `apps/extension/src/modules/shared/runtime-summary.ts`
- Structure: domain-oriented folders rather than framework-oriented layers

**`apps/extension/src/modules/ai/`**

- Purpose: Unified internal AI access layer for enhancement and fallback work
- Contains: `facade.ts`, `registry.ts`, `types.ts`, `capabilities.ts`, `providers/`, `runtime/`, `use-cases/`
- Key files: `apps/extension/src/modules/ai/providers/ollama.ts`, `apps/extension/src/modules/ai/providers/webllm.ts`, `apps/extension/src/modules/ai/providers/mock.ts`, `apps/extension/src/modules/ai/runtime/webllm-runtime.ts`
- Notes: the extension no longer routes these providers through the old translation provider registry

**`apps/extension/src/modules/language/`**

- Purpose: Native site capability detection, recipe generation, and switching
- Contains: `detection/`, `inference/`, `normalization/`, `switching/`, `orchestrator.ts`, `resolver.ts`
- Key files: `apps/extension/src/modules/language/resolver.ts`, `apps/extension/src/modules/language/orchestrator.ts`, `apps/extension/src/modules/language/inference/llm-detector.ts`

**`apps/extension/src/modules/translation/`**

- Purpose: Translation fallback routing, batch pipeline, cache, and the non-AI `wasm-nmt` baseline
- Contains: `router.ts`, `pipeline.ts`, `cache.ts`, `types.ts`, `providers/`
- Key files: `apps/extension/src/modules/translation/router.ts`, `apps/extension/src/modules/translation/pipeline.ts`, `apps/extension/src/modules/translation/providers/wasm-nmt.ts`, `apps/extension/src/modules/translation/providers/wasm-nmt-runtime.ts`, `apps/extension/src/modules/translation/providers/base.ts`

**`apps/extension/src/modules/messaging/`**

- Purpose: Typed cross-context protocol and transport helpers
- Contains: `protocol.ts`, `rpc.ts`, `background-handlers.ts`, `content-handlers.ts`, `offscreen-handlers.ts`
- Key files: `apps/extension/src/modules/messaging/protocol.ts`, `apps/extension/src/modules/messaging/offscreen-handlers.ts`

**`apps/extension/src/modules/storage/`**

- Purpose: Persistent settings and state backed by browser storage
- Contains: `settings.ts`, `state.ts`, `keys.ts`
- Key files: `apps/extension/src/modules/storage/settings.ts`, `apps/extension/src/modules/storage/state.ts`

**`apps/extension/src/modules/shared/`**

- Purpose: Logging, metrics, runtime summaries, release checklist, shared helpers
- Contains: `logger.ts`, `metrics.ts`, `runtime-summary.ts`, `release-checklist.ts`, `utils.ts`, `errors.ts`
- Key files: `apps/extension/src/modules/shared/runtime-summary.ts`, `apps/extension/src/modules/shared/metrics.ts`

**`apps/website/`**

- Purpose: Standalone Vite site
- Contains: `index.html`, `src/main.ts`, `src/style.css`, starter assets
- Key files: `apps/website/package.json`, `apps/website/src/main.ts`

**`.codex/`**

- Purpose: Get-Shit-Done workflow implementation and local agent/skill assets
- Contains: `get-shit-done/`, `skills/`, `agents/`, config files
- Key files: `.codex/get-shit-done/workflows/*`, `.codex/skills/*`

## Key File Locations

**Entry Points**

- `apps/extension/src/entrypoints/background.ts` - background runtime bootstrap
- `apps/extension/src/entrypoints/offscreen/main.ts` - offscreen task bootstrap
- `apps/extension/src/entrypoints/page-language.content/index.ts` - injected content script
- `apps/extension/src/entrypoints/popup/main.ts` - popup surface bootstrap
- `apps/extension/src/entrypoints/options/main.ts` - options surface bootstrap
- `apps/extension/src/entrypoints/sidepanel/main.ts` - sidepanel bootstrap
- `apps/website/src/main.ts` - website app bootstrap

**Configuration**

- `package.json` - root workspace scripts and package manager metadata
- `pnpm-workspace.yaml` - workspace package discovery
- `vite.config.ts` - root Vite+ behavior and staged hook
- `apps/extension/wxt.config.ts` - extension manifest/build config
- `apps/extension/tsconfig.json` - extension `~/*` alias config

**Core Logic**

- `apps/extension/src/modules/language/` - native detection, resolution, switching, recipe handling
- `apps/extension/src/modules/translation/` - provider routing, batch pipeline, cache, deterministic fallback
- `apps/extension/src/modules/ai/` - AI facade, registry, providers, and runtime management
- `apps/extension/src/modules/messaging/` - background/content/offscreen protocol and transport
- `apps/extension/src/modules/runtime/` - mode and session orchestration

**UI / Diagnostics**

- `apps/extension/src/modules/ui/StartupDashboard.svelte` - diagnostics and settings dashboard
- `apps/extension/src/modules/shared/runtime-summary.ts` - read model for popup/options/sidepanel
- `apps/extension/src/entrypoints/popup/App.svelte`, `apps/extension/src/entrypoints/options/App.svelte`, `apps/extension/src/entrypoints/sidepanel/App.svelte` - user-facing shells

**Testing**

- No dedicated test directories or `*.test.*` files were found in this pass

**Documentation**

- `README.md` - product overview and run/build instructions
- `docs/architecture.md` - repository-level architecture narrative
- `AGENTS.md` and `apps/extension/AGENTS.md` - agent workflow conventions

## Naming Conventions

**Files**

- `kebab-case.ts` and `kebab-case.ts`-style module naming in `src/modules/*`
- `App.svelte` / `main.ts` pattern inside UI entrypoint directories
- `index.ts` used for some entry/bootstrap files and module roots

**Directories**

- Domain folders under `src/modules/` (`language`, `translation`, `runtime`, `ai`, etc.)
- Hyphenated special entrypoint directory `page-language.content/` for the content script

**Special Patterns**

- `~/*` alias resolves to `apps/extension/src/*`
- WXT generated files live in `apps/extension/.wxt/`
- Built extension artifacts currently appear in `apps/extension/.output/`

## Where to Add New Code

**New extension feature**

- Primary code: `apps/extension/src/modules/<domain>/`
- UI surface wiring: `apps/extension/src/entrypoints/<surface>/`
- Shared styling/UI primitives: `apps/extension/src/modules/ui/`

**New AI provider or fallback behavior**

- Unified AI access: `apps/extension/src/modules/ai/`
- Translation fallback routing: `apps/extension/src/modules/translation/router.ts`
- Batch translation / page mutation: `apps/extension/src/modules/translation/pipeline.ts`
- Non-AI offline baseline: `apps/extension/src/modules/translation/providers/wasm-nmt.ts`

**New browser/runtime adapter**

- Implementation: `apps/extension/src/modules/browser/`
- Protocol hooks if cross-context: `apps/extension/src/modules/messaging/`

**Utilities / shared state**

- Shared helpers: `apps/extension/src/modules/shared/`
- Persistent settings/state: `apps/extension/src/modules/storage/`

## Special Directories

**`apps/extension/.wxt/`**

- Purpose: WXT generated support files
- Source: auto-generated by `vp exec wxt prepare`
- Committed: should generally be treated as generated support output

**`apps/extension/.output/`**

- Purpose: built extension artifacts such as packaged chrome-mv3 output
- Source: build/zip pipeline
- Committed: generated artifact policy should be reviewed if the directory remains tracked

**`packages/`**

- Purpose: reserved for future shared packages
- Source: manual project structure
- Committed: yes, but currently empty

---

_Structure analysis: 2026-03-27_
_Refresh when directory layout or new top-level apps change_

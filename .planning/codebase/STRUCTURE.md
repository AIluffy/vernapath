# Codebase Structure

**Analysis Date:** 2026-03-27

## Directory Layout

```text
translate/
├── .agents/ # Locally installed/shared skills
├── .codex/ # GSD workflows, templates, skills, and agent definitions
├── apps/
│   ├── extension/ # Main product: WXT browser extension
│   └── website/ # Secondary Vite app, currently starter scaffold
├── docs/ # Hand-written architecture/product documentation
├── packages/ # Present but currently empty
├── AGENTS.md # Repo-wide workflow/tooling instructions
├── package.json # Workspace manifest and top-level scripts
├── tsconfig.json # Root TypeScript defaults
├── vite.config.ts # Vite+ root config and staged hooks
└── skills-lock.json # Imported skill source lock metadata
```

## Directory Purposes

**`apps/extension/`:**

- Purpose: Main browser extension application
- Contains: WXT config, Svelte entrypoints, domain modules, public assets, Tailwind/PostCSS config
- Key files: `apps/extension/wxt.config.ts`, `apps/extension/package.json`, `apps/extension/src/app.config.ts`
- Subdirectories: `src/entrypoints/`, `src/modules/`, `public/`, generated `.wxt/`, build output `.output/`

**`apps/extension/src/entrypoints/`:**

- Purpose: WXT runtime entry surfaces
- Contains: `background.ts`, `page-language.content/`, `popup/`, `options/`, `sidepanel/`, `offscreen/`
- Key files: `apps/extension/src/entrypoints/background.ts`, `apps/extension/src/entrypoints/page-language.content/index.ts`
- Subdirectories: one folder per surface with local `App.svelte`, `main.ts`, and `index.html` where relevant

**`apps/extension/src/modules/`:**

- Purpose: Shared product/runtime logic
- Contains: `browser`, `language`, `messaging`, `runtime`, `shared`, `storage`, `translation`, `ui`
- Key files: `apps/extension/src/modules/language/orchestrator.ts`, `apps/extension/src/modules/translation/pipeline.ts`, `apps/extension/src/modules/shared/runtime-summary.ts`
- Subdirectories: mostly domain-oriented, not layer-by-filetype

**`apps/website/`:**

- Purpose: Small standalone Vite site
- Contains: `index.html`, `src/main.ts`, `src/style.css`, starter assets and counter helper
- Key files: `apps/website/package.json`, `apps/website/src/main.ts`
- Subdirectories: `src/`, `public/`

**`.codex/`:**

- Purpose: Get-Shit-Done workflow implementation and local agent/skill assets
- Contains: `get-shit-done/`, `skills/`, `agents/`, config files
- Key files: `.codex/get-shit-done/workflows/*`, `.codex/skills/*`
- Subdirectories: many workflow resources, separate from application runtime

## Key File Locations

**Entry Points:**

- `apps/extension/src/entrypoints/background.ts` - background runtime bootstrap
- `apps/extension/src/entrypoints/page-language.content/index.ts` - injected content script
- `apps/website/src/main.ts` - website app bootstrap

**Configuration:**

- `package.json` - root workspace scripts and engine/package-manager requirements
- `vite.config.ts` - root Vite+ behavior and staged hook
- `apps/extension/wxt.config.ts` - extension manifest/build config
- `apps/extension/tsconfig.json` - extension `~/*` alias config

**Core Logic:**

- `apps/extension/src/modules/language/` - native detection, resolution, switching, recipe handling
- `apps/extension/src/modules/translation/` - provider routing, pipeline, cache, adapters
- `apps/extension/src/modules/messaging/` - background/content/offscreen protocol and transport
- `apps/extension/src/modules/runtime/` - mode and session orchestration

**Testing:**

- No dedicated test directories or `*.test.*` files were found in this pass

**Documentation:**

- `README.md` - product overview and run/build instructions
- `docs/architecture.md` - extension architecture narrative
- `AGENTS.md` and `apps/extension/AGENTS.md` - agent workflow conventions

## Naming Conventions

**Files:**

- `kebab-case.ts` and `kebab-case.ts`-style module naming in `src/modules/*`
- `App.svelte` / `main.ts` pattern inside UI entrypoint directories
- `index.ts` used for some entry/bootstrap files and module roots

**Directories:**

- Domain folders under `src/modules/` (`language`, `translation`, `runtime`, etc.)
- Hyphenated special entrypoint directory `page-language.content/` for the content script

**Special Patterns:**

- `~/*` alias resolves to `apps/extension/src/*`
- WXT generated files live in `apps/extension/.wxt/`
- Built extension artifacts currently appear in `apps/extension/.output/`

## Where to Add New Code

**New extension feature:**

- Primary code: `apps/extension/src/modules/<domain>/`
- UI surface wiring: `apps/extension/src/entrypoints/<surface>/`
- Shared styling/UI primitives: `apps/extension/src/modules/ui/`

**New translation provider:**

- Implementation: `apps/extension/src/modules/translation/providers/`
- Registration: `apps/extension/src/modules/translation/providers/registry.ts`
- Routing changes: `apps/extension/src/modules/translation/router.ts`

**New browser/runtime adapter:**

- Implementation: `apps/extension/src/modules/browser/`
- Protocol hooks if cross-context: `apps/extension/src/modules/messaging/`

**Utilities / shared state:**

- Shared helpers: `apps/extension/src/modules/shared/`
- Persistent settings/state: `apps/extension/src/modules/storage/`

## Special Directories

**`apps/extension/.wxt/`:**

- Purpose: WXT generated support files
- Source: auto-generated by `vp exec wxt prepare`
- Committed: appears present locally, but should generally be treated as generated support output

**`apps/extension/.output/`:**

- Purpose: built extension artifacts such as `extension-0.1.0-chrome.zip`
- Source: build/zip pipeline
- Committed: currently present in the repo tree and worth reviewing as a generated-artifact policy decision

**`packages/`:**

- Purpose: likely reserved for future shared packages
- Source: manual project structure
- Committed: yes, but currently empty

---

_Structure analysis: 2026-03-27_
_Update when directory structure changes_

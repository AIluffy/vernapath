# Codebase Structure

**Analysis Date:** 2026-03-27

## Directory Layout

```text
translate/
├── .agents/ # Local shared skills
├── .codex/ # GSD workflows, templates, agents, and skills
├── .planning/ # Planning state and codebase maps
├── apps/
│   ├── extension/ # Primary WXT browser extension app
│   └── website/ # Small standalone Vite website
├── docs/ # Hand-written project docs
├── packages/ # Workspace package slot; currently empty
├── AGENTS.md # Repo-wide workflow/tooling instructions
├── DESIGN.md # Product/design notes
├── PRD.md # Product requirements
├── README.md # Top-level overview
├── TECH.md # Technical notes
├── package.json # Root scripts and workspace manifest
├── pnpm-workspace.yaml # Workspace globs and catalog
├── tsconfig.json # Root TypeScript defaults
└── vite.config.ts # Root Vite+ config
```

## Directory Purposes

**`apps/extension/`**

- Purpose: Main product application.
- Contains: WXT config, Svelte entrypoints, shared extension source, public icons, Tailwind/PostCSS config.
- Key files: `apps/extension/package.json`, `apps/extension/wxt.config.ts`, `apps/extension/tsconfig.json`, `apps/extension/tailwind.config.js`, `apps/extension/src/app.config.ts`.
- Subdirectories: `public/`, `src/`, generated `.wxt/`, generated `.output/`.

**`apps/extension/src/entrypoints/`**

- Purpose: Browser-context entry surfaces and entrypoint-local UI.
- Contains: `background.ts`, `offscreen/`, `options/`, `page-language.content/`, `popup/`, `sidepanel/`.
- Key files: `apps/extension/src/entrypoints/background.ts`, `apps/extension/src/entrypoints/offscreen/main.ts`, `apps/extension/src/entrypoints/page-language.content/index.ts`.
- Subdirectories: Each visible page typically has `index.html`, `main.ts`, and `App.svelte`; the content script also has `ui/`.

**`apps/extension/src/lib/`**

- Purpose: Shared runtime and business logic for the extension.
- Contains: `ai/`, `browser/`, `language/`, `messaging/`, `runtime/`, `shared/`, `storage/`, `translation/`.
- Key files: `apps/extension/src/lib/language/orchestrator.ts`, `apps/extension/src/lib/language/resolver.ts`, `apps/extension/src/lib/translation/router.ts`, `apps/extension/src/lib/translation/pipeline.ts`, `apps/extension/src/lib/shared/runtime-summary.ts`.
- Subdirectories: Organized by domain rather than by browser surface.

**`apps/extension/src/components/`**

- Purpose: Shared reusable Svelte components.
- Contains: `dashboard/StartupDashboard.svelte`.
- Key files: `apps/extension/src/components/dashboard/StartupDashboard.svelte`.
- Subdirectories: Currently only `dashboard/`.

**`apps/extension/src/assets/styles/`**

- Purpose: Shared processed styles for extension surfaces.
- Contains: `app.css`.
- Key files: `apps/extension/src/assets/styles/app.css`.
- Subdirectories: None right now.

**`apps/extension/src/utils/`**

- Purpose: Generic helpers that are not specific to one domain.
- Contains: `index.ts`.
- Key files: `apps/extension/src/utils/index.ts`.
- Subdirectories: None right now.

**`apps/website/`**

- Purpose: Standalone website app.
- Contains: `index.html`, `src/`, `public/`, package manifest, and TypeScript config.
- Key files: `apps/website/package.json`, `apps/website/src/main.ts`, `apps/website/src/style.css`.
- Subdirectories: `src/assets/` for site assets.

**`.codex/`**

- Purpose: Local automation/workflow system checked into the repo.
- Contains: `get-shit-done/`, `skills/`, `agents/`.
- Key files: `.codex/get-shit-done/templates/codebase/architecture.md`, `.codex/get-shit-done/templates/codebase/structure.md`.
- Subdirectories: Workflow, template, and skill trees.

## Key File Locations

**Entry Points:**

- `apps/extension/src/entrypoints/background.ts`: Background bootstrap.
- `apps/extension/src/entrypoints/page-language.content/index.ts`: Content script bootstrap and UI mount.
- `apps/extension/src/entrypoints/offscreen/main.ts`: Offscreen document bootstrap.
- `apps/extension/src/entrypoints/popup/main.ts`: Popup page bootstrap.
- `apps/extension/src/entrypoints/options/main.ts`: Options page bootstrap.
- `apps/extension/src/entrypoints/sidepanel/main.ts`: Sidepanel bootstrap.
- `apps/website/src/main.ts`: Website bootstrap.

**Configuration:**

- `package.json`: Root scripts for `dev`, `build:extension`, `check:extension`, and repo setup.
- `pnpm-workspace.yaml`: Workspace package globs and catalog entries.
- `vite.config.ts`: Root staged hook and lint defaults.
- `apps/extension/wxt.config.ts`: Extension manifest/build config with `srcDir: "src"`.
- `apps/extension/tsconfig.json`: `~/*` path alias to `./src/*`.
- `apps/extension/tailwind.config.js`: Tailwind content scan paths aligned with `src/entrypoints`, `src/components`, `src/lib`, `src/utils`, and `src/assets/styles`.

**Core Logic:**

- `apps/extension/src/lib/language/`: Native capability detection, normalization, recipes, and switching.
- `apps/extension/src/lib/translation/`: Translation provider routing, cache, and page-mutation pipeline.
- `apps/extension/src/lib/ai/`: AI provider adapters, registry, runtime helpers, and AI use cases.
- `apps/extension/src/lib/messaging/`: Cross-context protocol, RPC helpers, and runtime handlers.
- `apps/extension/src/lib/runtime/`: Session and mode orchestration.
- `apps/extension/src/lib/storage/`: Persistent settings and extension state.
- `apps/extension/src/lib/shared/`: Logging, metrics, runtime summary, errors, and release checklist data.

**UI Surfaces:**

- `apps/extension/src/components/dashboard/StartupDashboard.svelte`: Shared diagnostics/settings dashboard.
- `apps/extension/src/entrypoints/popup/App.svelte`: Popup wrapper around the dashboard.
- `apps/extension/src/entrypoints/options/App.svelte`: Options wrapper around the dashboard.
- `apps/extension/src/entrypoints/sidepanel/App.svelte`: Sidepanel wrapper around the dashboard.
- `apps/extension/src/entrypoints/page-language.content/ui/LanguageSwitcher.svelte`: In-page language switch UI.

**Testing:**

- No dedicated `test/`, `tests/`, or `*.test.*` files were found in this repository scan.

**Documentation:**

- `README.md`: Repo overview.
- `apps/extension/README.md`: Extension-specific setup and source layout notes.
- `AGENTS.md`: Repo-wide tooling instructions.
- `apps/extension/AGENTS.md`: Extension-specific source layout and guardrails.
- `docs/architecture.md`: Hand-written architecture doc.

## Naming Conventions

**Files:**

- `kebab-case.ts` for most shared TypeScript modules in `apps/extension/src/lib/*`.
- `PascalCase.svelte` for reusable Svelte components such as `apps/extension/src/components/dashboard/StartupDashboard.svelte`.
- `App.svelte`, `main.ts`, and `index.html` for extension page entrypoint folders.

**Directories:**

- Domain directories under `apps/extension/src/lib/` such as `language`, `translation`, `messaging`, and `runtime`.
- Feature/surface directories under `apps/extension/src/entrypoints/`.
- Special hyphenated content-script directory `apps/extension/src/entrypoints/page-language.content/`.

**Special Patterns:**

- `~/*` imports resolve to `apps/extension/src/*`.
- Shared business logic goes in `apps/extension/src/lib/*`, not in entrypoint folders.
- The old `apps/extension/src/modules/` layout is not present in the current tree.

## Where to Add New Code

**New extension feature:**

- Primary runtime logic: `apps/extension/src/lib/<domain>/`
- Browser surface wiring: `apps/extension/src/entrypoints/<surface>/`
- Shared UI: `apps/extension/src/components/`

**New native detection or switching behavior:**

- Detection/inference: `apps/extension/src/lib/language/detection/` or `apps/extension/src/lib/language/inference/`
- Orchestration: `apps/extension/src/lib/language/orchestrator.ts`
- Verification/switch strategy: `apps/extension/src/lib/language/switching/`

**New translation provider or fallback path:**

- AI-backed provider: `apps/extension/src/lib/ai/providers/`
- Translation routing/pipeline changes: `apps/extension/src/lib/translation/router.ts` and `apps/extension/src/lib/translation/pipeline.ts`
- Non-AI provider support: `apps/extension/src/lib/translation/providers/`
- Offscreen lifecycle work: `apps/extension/src/lib/messaging/offscreen-handlers.ts`

**New shared component or style:**

- Component: `apps/extension/src/components/`
- Shared CSS: `apps/extension/src/assets/styles/`
- Entrypoint-local UI only: keep it under that specific `apps/extension/src/entrypoints/<surface>/` folder.

**New utilities or shared helpers:**

- Generic utility: `apps/extension/src/utils/index.ts` or a new file in `apps/extension/src/utils/`
- Shared runtime helper with extension context: `apps/extension/src/lib/shared/`

## Special Directories

**`apps/extension/.wxt/`**

- Purpose: Generated WXT support files such as `tsconfig.json` and type output.
- Source: Produced by WXT prepare/build flows.
- Committed: Present in the working tree, but should still be treated as generated support output.

**`apps/extension/.output/`**

- Purpose: Built extension artifacts and packaged zip output.
- Source: `vp run extension#build` / `vp run extension#zip`.
- Committed: Generated artifact directory currently present in the working tree.

**`.planning/codebase/`**

- Purpose: Current codebase-map documents used for planning.
- Source: Maintained manually through mapping refreshes.
- Committed: Yes.

**`packages/`**

- Purpose: Reserved workspace area for future shared packages.
- Source: Manual repository structure.
- Committed: Yes, but currently empty.

---

_Structure analysis: 2026-03-27_
_Refresh when top-level apps, extension source layout, or generated-directory policy changes_

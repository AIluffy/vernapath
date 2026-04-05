# Codebase Structure

**Analysis Date:** 2026-04-05

## Directory Layout

```text
translate/
├── .agents/ # Local shared skills and agent resources
├── .codex/ # GSD workflows, templates, skills, and automation assets
├── .planning/ # Planning state, milestones, and codebase maps
├── apps/
│   ├── extension/ # Primary WXT MV3 browser extension app
│   └── website/ # Separate starter Vite website app
├── docs/ # Hand-written project docs
├── packages/ # Reserved workspace package area (currently empty)
├── AGENTS.md # Repo-wide tooling and workflow instructions
├── DESIGN.md # Product/design notes
├── PRD.md # Product requirements
├── README.md # Top-level product and workflow overview
├── TECH.md # Technical notes and older architecture narrative
├── package.json # Root workspace scripts
├── pnpm-workspace.yaml # Workspace globs and dependency catalog
├── tsconfig.json # Root TypeScript defaults
└── vite.config.ts # Root Vite+ config
```

## Directory Purposes

**`apps/extension/`**

- Purpose: Main product application.
- Contains: WXT manifest/build config, extension source, public icons, Tailwind config, generated outputs.
- Key files: `apps/extension/package.json`, `apps/extension/wxt.config.ts`, `apps/extension/tsconfig.json`, `apps/extension/tailwind.config.js`, `apps/extension/README.md`.
- Subdirectories: `public/`, `src/`, generated `.wxt/`, generated `.output/`, local `.vscode/`, and app-local `node_modules/`.

**`apps/extension/src/entrypoints/`**

- Purpose: Browser runtime surfaces and extension page shells.
- Contains: `background.ts`, `dashboard/`, `offscreen/`, `options/`, `page-language.content/`.
- Key files: `apps/extension/src/entrypoints/background.ts`, `apps/extension/src/entrypoints/dashboard/App.svelte`, `apps/extension/src/entrypoints/page-language.content/index.ts`, `apps/extension/src/entrypoints/offscreen/main.ts`.
- Subdirectories: `dashboard/routes/` for top-level dashboard views, `dashboard/components/` for page-shell composition, `page-language.content/ui/` for injected overlay UI.

**`apps/extension/src/lib/`**

- Purpose: Shared extension runtime and business logic.
- Contains: `ai/`, `browser/`, `debug/`, `language/`, `messaging/`, `runtime/`, `shared/`, `storage/`, `translation/`, plus `utils.ts`.
- Key files: `apps/extension/src/lib/language/resolver.ts`, `apps/extension/src/lib/language/orchestrator.ts`, `apps/extension/src/lib/messaging/background-handlers.ts`, `apps/extension/src/lib/shared/runtime-summary.ts`, `apps/extension/src/lib/translation/router.ts`, `apps/extension/src/lib/translation/pipeline.ts`.
- Subdirectories: Domain-first folders rather than surface-first folders.

**`apps/extension/src/components/`**

- Purpose: Reusable Svelte components and shared UI primitives.
- Contains: Product-specific components under `language/` and `onboarding/`, plus a large `ui/` component library.
- Key files: `apps/extension/src/components/language/LanguageSelector.svelte`, `apps/extension/src/components/onboarding/OnboardShell.svelte`, `apps/extension/src/components/ui/index.ts`.
- Subdirectories: Product components by feature and many `ui/<component>/` export folders.

**`apps/extension/src/assets/styles/`**

- Purpose: Shared processed CSS for extension surfaces.
- Contains: `app.css`.
- Key files: `apps/extension/src/assets/styles/app.css`.
- Subdirectories: None right now.

**`apps/extension/src/hooks/`**

- Purpose: Svelte-specific shared hooks/state helpers.
- Contains: `is-mobile.svelte.ts`.
- Key files: `apps/extension/src/hooks/is-mobile.svelte.ts`.
- Subdirectories: None right now.

**`apps/extension/src/utils/`**

- Purpose: Generic utility helpers outside domain folders.
- Contains: `index.ts`.
- Key files: `apps/extension/src/utils/index.ts`.
- Subdirectories: None right now.

**`apps/website/`**

- Purpose: Standalone website app, currently close to a default Vite starter.
- Contains: `index.html`, `src/`, `public/`, package manifest, TypeScript config, and app-local `node_modules/`.
- Key files: `apps/website/package.json`, `apps/website/src/main.ts`, `apps/website/src/style.css`.
- Subdirectories: `src/assets/` for starter assets.

**`.codex/`**

- Purpose: Checked-in GSD workflow system for planning and repository automation.
- Contains: `get-shit-done/`, `skills/`, `agents/`.
- Key files: `.codex/get-shit-done/templates/codebase/architecture.md`, `.codex/get-shit-done/templates/codebase/structure.md`.
- Subdirectories: Workflow definitions, templates, and skill trees.

**`.planning/`**

- Purpose: Long-lived planning artifacts and project state.
- Contains: `STATE.md`, project/milestone docs, and `.planning/codebase/*.md`.
- Key files: `.planning/STATE.md`, `.planning/codebase/ARCHITECTURE.md`, `.planning/codebase/STRUCTURE.md`.
- Subdirectories: `codebase/` plus milestone/project planning files.

## Key File Locations

**Entry Points:**

- `apps/extension/src/entrypoints/background.ts`: Background bootstrap.
- `apps/extension/src/entrypoints/page-language.content/index.ts`: Content script bootstrap and injected UI mount.
- `apps/extension/src/entrypoints/offscreen/main.ts`: Offscreen document bootstrap.
- `apps/extension/src/entrypoints/dashboard/main.ts`: Dashboard page bootstrap.
- `apps/extension/src/entrypoints/options/main.ts`: Options page bootstrap.
- `apps/website/src/main.ts`: Website bootstrap.

**Configuration:**

- `package.json`: Root scripts for repo workflows and extension aliases.
- `pnpm-workspace.yaml`: Workspace globs and shared dependency catalog.
- `vite.config.ts`: Root Vite+ config.
- `apps/extension/wxt.config.ts`: Extension manifest/build configuration with `srcDir: "src"`.
- `apps/extension/tsconfig.json`: Extension TypeScript config with `~/*` path alias.
- `apps/extension/tailwind.config.js`: Tailwind content scanning for extension source folders.
- `apps/website/tsconfig.json`: Website TypeScript config.

**Core Logic:**

- `apps/extension/src/lib/language/`: Native capability detection, normalization, recipes, and switching.
- `apps/extension/src/lib/translation/`: Fallback provider routing, cache, status, and DOM mutation pipeline.
- `apps/extension/src/lib/ai/`: AI providers, facades, runtime state, and LLM use cases.
- `apps/extension/src/lib/messaging/`: Typed protocol, RPC helpers, and background/content/offscreen handlers.
- `apps/extension/src/lib/runtime/`: Session, mode, dashboard-target, feature flags, and reset orchestration.
- `apps/extension/src/lib/storage/`: Settings, keys, and persistent extension state.
- `apps/extension/src/lib/shared/`: Runtime summary, logs, metrics, provider summaries, onboarding, and release checklist helpers.
- `apps/extension/src/lib/browser/`: Browser APIs, permissions, tabs, offscreen, and dashboard-page helpers.

**UI Surfaces:**

- `apps/extension/src/entrypoints/dashboard/routes/DashboardPage.svelte`: Main dashboard surface.
- `apps/extension/src/entrypoints/dashboard/routes/OnboardingPage.svelte`: Install/onboarding flow.
- `apps/extension/src/entrypoints/dashboard/routes/SettingsPage.svelte`: Dashboard settings route.
- `apps/extension/src/entrypoints/page-language.content/ui/FloatingLauncher.svelte`: Compact in-page launcher.
- `apps/extension/src/entrypoints/page-language.content/ui/DebugPanelLauncher.svelte`: Debug-oriented injected UI.
- `apps/extension/src/components/onboarding/`: Shared onboarding cards, controls, and shell pieces.

**Testing:**

- No dedicated `test/`, `tests/`, or `*.test.*` files were found in this repository scan.

**Documentation:**

- `README.md`: Repo overview and product principles.
- `apps/extension/README.md`: Extension-specific setup notes.
- `AGENTS.md`: Repo-wide toolchain guidance.
- `apps/extension/AGENTS.md`: Extension source-layout and workflow guardrails.
- `docs/architecture.md`: Hand-written extension architecture summary.
- `TECH.md`: Older technical notes that partly predate the current `src/lib/*` layout.

## Naming Conventions

**Files:**

- `kebab-case.ts` for most shared modules under `apps/extension/src/lib/*`.
- `PascalCase.svelte` for Svelte components such as `LanguageSelector.svelte` and dashboard/onboarding pieces.
- `App.svelte`, `main.ts`, and `index.html` for page-style extension entrypoint folders.
- `*.svelte.ts` for Svelte-aware state/helper modules such as `is-mobile.svelte.ts` and `data-table.svelte.ts`.

**Directories:**

- Domain directories under `apps/extension/src/lib/` such as `language`, `translation`, `messaging`, and `runtime`.
- Surface directories under `apps/extension/src/entrypoints/`.
- Component-library directories under `apps/extension/src/components/ui/<component>/`.
- Special hyphenated content-script directory `apps/extension/src/entrypoints/page-language.content/`.

**Special Patterns:**

- `~/*` imports resolve to `apps/extension/src/*`.
- Shared business logic belongs in `apps/extension/src/lib/*`, not in entrypoint folders.
- Shared reusable UI belongs in `apps/extension/src/components/*`.
- The old `apps/extension/src/modules/*` layout referenced in some older docs is not present in the current tree.

## Where to Add New Code

**New extension feature:**

- Primary runtime logic: `apps/extension/src/lib/<domain>/`
- Browser-surface wiring: `apps/extension/src/entrypoints/<surface>/`
- Shared UI: `apps/extension/src/components/`

**New native detection or switching behavior:**

- Detection heuristics: `apps/extension/src/lib/language/detection/`
- LLM-enhanced inference or recipe generation: `apps/extension/src/lib/language/inference/`
- Orchestration: `apps/extension/src/lib/language/orchestrator.ts`
- Verification/switch strategies: `apps/extension/src/lib/language/switching/`

**New translation provider or fallback behavior:**

- AI-backed provider adapter: `apps/extension/src/lib/ai/providers/`
- AI runtime lifecycle: `apps/extension/src/lib/ai/runtime/`
- Non-AI translation provider: `apps/extension/src/lib/translation/providers/`
- Routing/pipeline changes: `apps/extension/src/lib/translation/router.ts` and `apps/extension/src/lib/translation/pipeline.ts`
- Offscreen task handling: `apps/extension/src/lib/messaging/offscreen-handlers.ts`

**New dashboard or injected UI work:**

- Dashboard route/page shell: `apps/extension/src/entrypoints/dashboard/`
- Injected page UI: `apps/extension/src/entrypoints/page-language.content/ui/`
- Reusable product component: `apps/extension/src/components/language/` or `apps/extension/src/components/onboarding/`
- Reusable primitive: `apps/extension/src/components/ui/`

**Utilities and shared helpers:**

- Generic helper: `apps/extension/src/utils/` or `apps/extension/src/lib/utils.ts`
- Extension-aware shared helper: `apps/extension/src/lib/shared/`
- Browser-only helper: `apps/extension/src/lib/browser/`

## Special Directories

**`apps/extension/.wxt/`**

- Purpose: Generated WXT support files and prepared runtime artifacts.
- Source: Produced by `vp exec wxt prepare` and build flows.
- Committed: Present in the working tree but should be treated as generated.

**`apps/extension/.output/`**

- Purpose: Built extension artifacts and packaged outputs.
- Source: `vp run extension#build` and `vp run extension#zip`.
- Committed: Generated artifact directory currently present in the working tree.

**`apps/extension/node_modules/` and `apps/website/node_modules/`**

- Purpose: App-local installed dependencies.
- Source: `vp install`.
- Committed: No.

**`.planning/codebase/`**

- Purpose: Current codebase-map documents used for planning and onboarding.
- Source: Manual/agent-maintained mapping refreshes.
- Committed: Yes.

**`packages/`**

- Purpose: Reserved workspace area for future shared packages.
- Source: Manual repository structure.
- Committed: Yes, but currently empty.

---

_Structure analysis: 2026-04-05_
_Refresh when top-level apps, extension source layout, or generated-directory policy changes_

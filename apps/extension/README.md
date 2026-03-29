# WXT + Svelte

This template should help get you started developing with Svelte in WXT.

## Vite+ Commands

Run the extension through the monorepo root:

```bash
vp run dev:extension
vp run check:extension
vp run build:extension
vp run zip:extension
```

## Source Layout

- `src/entrypoints`: WXT entrypoints and entrypoint-local UI
- `src/entrypoints/dashboard`: canonical extension page entrypoint for dashboard, settings, and onboarding routes
- `src/lib`: shared extension logic and runtime services
- `src/components`: shared reusable Svelte components
- `src/assets/styles`: shared processed CSS
- `src/utils`: generic helpers
- project-root `modules/`: reserved for future local WXT modules

## Recommended IDE Setup

[VS Code](https://code.visualstudio.com/) + [Svelte](https://marketplace.visualstudio.com/items?itemName=svelte.svelte-vscode).

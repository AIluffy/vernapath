# Extension Agent Notes

This file applies specifically to [apps/extension](/Users/zhangxueai/Projects/idea/translate/apps/extension) and is the source of truth for extension-specific conventions. The repository-level [AGENTS.md](/Users/zhangxueai/Projects/idea/translate/AGENTS.md) keeps only project-wide tooling guidance.

## Source Layout

- Extension source lives under [src](/Users/zhangxueai/Projects/idea/translate/apps/extension/src).
- WXT entrypoints live under [src/entrypoints](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/entrypoints).
- Shared feature modules live under [src/modules](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/modules).
- Extension runtime config lives at [src/app.config.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/app.config.ts).

## Import Conventions

- Inside [src/modules](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/modules), use `~/*` imports consistently.
- From [src/entrypoints](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/entrypoints) into shared modules, use `~/*`.
- Local UI composition within a single entrypoint folder may keep relative imports such as `./App.svelte` or `./ui/LanguageSwitcher.svelte`.
- Do not reintroduce mixed alias and deep relative imports in the same module tree unless there is a very local reason.

## WXT Configuration Coupling

If source paths move again, update these files together:

- [wxt.config.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/wxt.config.ts)
- [tsconfig.json](/Users/zhangxueai/Projects/idea/translate/apps/extension/tsconfig.json)
- [tailwind.config.js](/Users/zhangxueai/Projects/idea/translate/apps/extension/tailwind.config.js)

Current expectations:

- `wxt.config.ts` uses `srcDir: "src"`
- `tsconfig.json` maps `~/*` to `./src/*`
- `tailwind.config.js` scans `./src/entrypoints/**/*` and `./src/modules/**/*`

## Product Flow Guardrails

- Preserve `Native First`: resolve native site capability before attempting fallback translation.
- Preserve `Translation Fallback`: translation providers are fallback only, not the primary path.
- Preserve `LLM as enhancer`: LLM-assisted detection supplements heuristic evidence and must not replace the resolver pipeline.
- Keep browser capability and permission checks inside [src/modules/browser](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/modules/browser).
- Keep UI surfaces focused on display and user actions. Heavy logic belongs in `modules`, `background`, or `offscreen`.

## Verification Expectations

Before wrapping up extension code changes, prefer running:

```bash
vp run extension#check
vp run extension#build
```

If you edit a `.svelte` file, also run the Svelte autofixer on the changed file:

```bash
npx @sveltejs/mcp svelte-autofixer /absolute/path/to/file.svelte --svelte-version 5
```

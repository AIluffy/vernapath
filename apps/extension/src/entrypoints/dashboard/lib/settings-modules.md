# Settings Dashboard Modules

The settings dashboard keeps two stable public entry points:

- `settings-page-model.ts` builds the read-only view model consumed by Svelte settings components.
- `settings-action-handlers.ts` builds the action handler object consumed by Svelte settings components.

Callers should continue importing from those public entry points. Internal modules below are split by responsibility so adding a field or action does not require editing a single giant file.

## Page Model

- `settings-page-model-types.ts`: public model types re-exported by `settings-page-model.ts`.
- `settings-page-simple-models.ts`: simple section projections for basic, general, language, diagnostics, cache, and experimental settings.
- `settings-page-provider-fields.ts`: provider config field controls, hints, placeholders, and select options.
- `settings-page-translation-providers.ts`: translation provider cards and grouped provider lists.
- `settings-page-provider-workspace.ts`: workspace card/config item assembly and provider ordering.
- `settings-page-provider-connect.ts`: provider workspace connection kind, status label, tone, and connected state.
- `settings-page-local-server-connection.ts`: Ollama and LM Studio connection panel models.
- `settings-page-webllm-connection.ts`: WebLLM connection panel model rows and runtime load actions.
- `settings-page-webllm.ts`: WebLLM settings section model and fallback runtime load state.
- `settings-page-select-options.ts`: localized select option builders.
- `settings-page-readiness.ts`: readiness banner label derivation.
- `settings-section-patch.ts`: settings section patch allowlist.

## Actions

- `settings-action-binders.ts`: wraps `runAction` and normalizes void/result handler behavior.
- `settings-action-dependencies.ts`: resolves app-settings action dependencies and provider config helper functions.
- `settings-action-groups.ts`: assembles action groups into the stable public return shape.
- `settings-action-basic-groups.ts`: basic and general action groups.
- `settings-action-provider-group.ts`: provider catalog/status action group.
- `settings-action-provider-workspace-group.ts`: provider workspace action group.
- `settings-action-runtime-groups.ts`: WebLLM and fallback runtime action groups.
- `settings-action-language-cache-groups.ts`: language, cache, and diagnostics action groups.

## Extension Rules

When adding settings UI state:

1. Add or update the model type in `settings-page-model-types.ts`.
2. Add derivation logic in the smallest matching `settings-page-*` module.
3. Keep `settings-page-model.ts` as a composition layer only.
4. Extend `settings-page-model.test.ts` when public model shape or behavior changes.

When adding settings actions:

1. Add the app-settings action in the relevant source module.
2. Add the handler to the matching `settings-action-*group*.ts` module.
3. Keep `settings-action-handlers.ts` and `settings-action-groups.ts` as composition layers only.
4. Extend `settings-action-handlers.test.ts` when public action group shape changes.

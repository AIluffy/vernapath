---
phase: 09-provider-ux-security-and-policy
plan: 01
subsystem: extension-settings
tags: [provider-settings, registry-driven-ui, dashboard, fallback-order, runtime-context]

requires: [08-02]
provides:
  - Registry-driven `providerSettings` persistence with legacy compatibility
  - Provider-scoped runtime context for `enabled`, `transport`, `baseUrl`, and `model`
  - Dynamic provider cards and structured enabled-provider ordering in Settings
affects: [09-02, phase-10, dashboard, routing-policy, provider-diagnostics]

tech-stack:
  added: []
  patterns:
    [
      registry-driven provider settings map,
      provider-scoped context resolution,
      summary-driven settings UI,
      structured fallback ordering controls,
    ]

key-files:
  created: []
  modified:
    - packages/translation-runtime/src/types.ts
    - apps/extension/src/lib/storage/settings.ts
    - apps/extension/src/lib/translation/providers/base.ts
    - apps/extension/src/lib/translation/provider-status.ts
    - apps/extension/src/lib/shared/provider-summary.ts
    - apps/extension/src/lib/shared/app-settings-summary.ts
    - apps/extension/src/entrypoints/dashboard/routes/SettingsPage.svelte

key-decisions:
  - "Shared `providerSettings` becomes the canonical extension-facing config surface while legacy Ollama/WebLLM/WASM fields stay synchronized for compatibility."
  - "Provider summaries now carry configuration, setup, transport, and safety metadata so the dashboard no longer has to hard-code provider cards."
  - "Fallback ordering moves from freeform text to a structured enabled-provider list, keeping native switching outside the sortable provider model."

patterns-established:
  - "Provider-scoped context: routing and status now resolve `enabled`, `transport`, `baseUrl`, and `model` per provider instead of using one shared generic context."
  - "Summary-driven settings: the dashboard renders registered provider cards from `summary.providers` rather than fixed provider arrays."

requirements-completed: [CFG-01]

# Metrics
duration: 2026-04-06
completed: 2026-04-06
---

# Phase 9 Plan 1: Provider Runtime Foundation Summary

**Registry-driven provider settings, provider-scoped runtime context, and a dynamic settings surface for fallback providers**

## Accomplishments

- Added `providerSettings` as a registry-driven config map and kept legacy local-provider settings synchronized for compatibility.
- Made provider status and routing context provider-scoped so each provider can carry its own `enabled`, `transport`, `baseUrl`, and `model`.
- Replaced the hard-coded provider card model in Settings with summary-driven cards and structured fallback ordering controls.

## Implementation Commit

- `fa6a814` `feat(09): add dynamic provider settings and policy guardrails`

## Files Created/Modified

- `packages/translation-runtime/src/types.ts` - Added `transport` to provider context so transport choice can flow through runtime code.
- `apps/extension/src/lib/storage/settings.ts` - Added `providerSettings`, normalization, legacy synchronization, and shared provider field setters.
- `apps/extension/src/lib/translation/provider-status.ts` - Added provider-scoped context building and truthful disabled status handling.
- `apps/extension/src/lib/shared/provider-summary.ts` - Generalized provider summaries to expose configuration, setup requirements, badges, and safety notes.
- `apps/extension/src/lib/shared/app-settings-summary.ts` - Added generic provider save actions and structured provider priority movement.
- `apps/extension/src/entrypoints/dashboard/routes/SettingsPage.svelte` - Replaced hard-coded provider arrays and raw priority text input with dynamic provider cards and structured ordering.

## Decisions Made

- Kept registry-driven common fields limited to `enabled`, `transport`, `baseUrl`, and `model` instead of introducing an arbitrary schema builder.
- Preserved provider-specific lifecycle actions for Ollama, WebLLM, and WASM NMT instead of flattening them into generic controls.
- Left native switching as a system route card outside user-managed fallback ordering.

## Deviations from Plan

None. Plan 09-01 goals landed as designed, even though the final implementation commit also included overlapping Phase 09 policy guardrail work in the same shared files.

## User Setup Required

None. Existing local-provider settings remain compatible; remote providers stay opt-in until configured.

## Next Phase Readiness

- The settings surface now exposes provider metadata cleanly enough for explicit privacy/setup guidance.
- Routing has enough provider-scoped context to enforce transport and policy guardrails in Plan 09-02.

---

_Phase: 09-provider-ux-security-and-policy_
_Completed: 2026-04-06_

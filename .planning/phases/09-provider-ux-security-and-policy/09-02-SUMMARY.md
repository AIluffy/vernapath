---
phase: 09-provider-ux-security-and-policy
plan: 02
subsystem: provider-policy
tags: [privacy-guidance, transport-policy, provider-ordering, native-first, remote-providers]

requires: [09-01]
provides:
  - Provider safety notes, setup requirements, and recommended transport messaging
  - Transport-aware anylang execution using selected provider transport
  - Route and ordering guardrails that preserve native-first and explicit remote reordering
affects: [phase-10, dashboard, provider-diagnostics, routing-policy]

tech-stack:
  added: []
  patterns:
    [
      metadata-derived provider safety copy,
      transport-aware provider execution context,
      explicit remote-priority preservation,
      normalized enabled-provider ordering,
    ]

key-files:
  created: []
  modified:
    - apps/extension/src/lib/shared/provider-summary.ts
    - apps/extension/src/entrypoints/dashboard/routes/SettingsPage.svelte
    - apps/extension/src/lib/translation/providers/anylang/base.ts
    - apps/extension/src/lib/translation/router.ts
    - apps/extension/src/lib/storage/settings.ts

key-decisions:
  - "Remote providers surface explicit privacy and transport guidance directly from provider metadata instead of UI-only copy tables."
  - "Selected provider transport now flows into `anylang` transport resolution, so the dashboard setting is a real runtime control rather than cosmetic state."
  - "Legacy local-bias flags no longer silently override an explicit user reorder that places a remote provider ahead of local providers."

patterns-established:
  - "Safety-first provider cards: setup requirements, privacy notes, badges, and recommended transport all render inside provider cards before enablement choices."
  - "Explicit remote priority preservation: local bias flags still shape defaults, but explicit remote ordering is respected once the user enables and reorders remote providers."

requirements-completed: [CFG-01, CFG-02]

# Metrics
duration: 2026-04-06
completed: 2026-04-06
---

# Phase 9 Plan 2: Provider UX, Security, and Policy Summary

**Remote-provider guidance, transport-aware routing, and guardrails that keep Native First intact while allowing explicit remote opt-in**

## Accomplishments

- Surfaced provider badges, setup requirements, privacy notes, supported transports, and recommended transports directly in provider cards.
- Made `anylang` transport resolution honor provider-selected transport while still blocking setup-missing or disallowed paths with explicit reasons.
- Preserved explicit remote reorder intent so a user-enabled remote provider can outrank local fallbacks only when the user truly moved it there.

## Implementation Commit

- `fa6a814` `feat(09): add dynamic provider settings and policy guardrails`

## Files Created/Modified

- `apps/extension/src/lib/shared/provider-summary.ts` - Added badges, safety notes, setup requirements, and transport metadata to provider summaries.
- `apps/extension/src/entrypoints/dashboard/routes/SettingsPage.svelte` - Rendered setup/privacy guidance and structured ordering controls directly in provider cards and fallback settings.
- `apps/extension/src/lib/translation/providers/anylang/base.ts` - Made selected provider transport part of actual `anylang` transport resolution.
- `apps/extension/src/lib/translation/router.ts` - Preserved explicit remote priority ordering over default local-bias flags while keeping native-first outside provider ordering.
- `apps/extension/src/lib/storage/settings.ts` - Normalized provider transport and enabled-provider ordering before routing consumes it.

## Decisions Made

- Kept remote providers disabled by default and made the privacy/gateway posture visible before enablement.
- Used provider metadata and setup requirements as the source of truth for safety copy, rather than duplicating remote-provider policy in UI constants.
- Normalized unsafe or invalid provider settings before route evaluation instead of accepting impossible combinations into runtime decisions.

## Deviations from Plan

None. The shared settings/runtime refactor from Plan 09-01 overlapped enough files that the final code landed as one integrated Phase 09 implementation commit.

## User Setup Required

Optional only: remote providers remain off until the user explicitly enables them and, when required, configures a base URL or gateway.

## Next Phase Readiness

- Phase 10 can now build on truthful provider settings, setup guidance, and policy-aware routing traces.
- Verification work can target observable provider decisions and blocked transport scenarios without reopening the settings model.

---

_Phase: 09-provider-ux-security-and-policy_
_Completed: 2026-04-06_

# Phase 6: Provider Runtime Foundation - Discussion Log (Assumptions Mode)

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions captured in CONTEXT.md — this log preserves the analysis.

**Date:** 2026-04-05
**Phase:** 06-provider-runtime-foundation
**Mode:** assumptions
**Areas analyzed:** provider identity and registration, shared runtime boundary, transport model, existing provider migration strategy

## Assumptions Presented

### Provider Identity and Registration

| Assumption                                                                                                                                         | Confidence | Evidence                                                                                                                                                                                                 |
| -------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Provider identity should move from hard-coded unions to registry-driven string ids, while execution stays limited to curated registered providers. | Confident  | `apps/extension/src/lib/translation/providers/base.ts`, `apps/extension/src/lib/storage/settings.ts`, `apps/extension/src/lib/messaging/protocol.ts`, `apps/extension/src/lib/shared/runtime-summary.ts` |

### Shared Runtime Boundary

| Assumption                                                                                                    | Confidence | Evidence                                                                                                                                     |
| ------------------------------------------------------------------------------------------------------------- | ---------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| The new provider contract should live in a shared package so extension runtime and a future API can reuse it. | Likely     | `.planning/ROADMAP.md`, `apps/extension/src/lib/translation/router.ts`, `apps/extension/src/lib/translation/provider-status.ts`, `packages/` |

### Transport Model

| Assumption                                                                                                         | Confidence | Evidence                                                                                                               |
| ------------------------------------------------------------------------------------------------------------------ | ---------- | ---------------------------------------------------------------------------------------------------------------------- |
| Phase 6 should define transport metadata and policy hooks now, but defer actual Web API execution to later phases. | Confident  | `.planning/ROADMAP.md`, `apps/extension/src/lib/translation/router.ts`, `apps/extension/src/lib/messaging/protocol.ts` |

### Existing Provider Migration Strategy

| Assumption                                                                                                                   | Confidence | Evidence                                                                                                                                                            |
| ---------------------------------------------------------------------------------------------------------------------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Existing providers should be adapter-wrapped behind the new contract instead of being rewritten during the foundation phase. | Confident  | `apps/extension/src/lib/translation/pipeline.ts`, `apps/extension/src/lib/translation/provider-status.ts`, `apps/extension/src/lib/messaging/offscreen-handlers.ts` |

## Corrections Made

- No corrections — all assumptions confirmed by the user with `用默认方案`.

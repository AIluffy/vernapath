# Phase 13: Unified AI SDK Contract Foundation - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-04-10
**Phase:** 13-Unified AI SDK Contract Foundation
**Areas discussed:** Contract layering, Execution boundary, Anylang bridge shape, Migration compatibility

---

## Contract layering

| Option | Description                                                                        | Selected |
| ------ | ---------------------------------------------------------------------------------- | -------- |
| A      | Keep a general LLM provider layer plus a separate translation contract layer.      | ✓        |
| B      | Collapse everything into one unified contract.                                     |          |
| C      | Use AI SDK provider objects as the only contract with minimal project abstraction. |          |

**User's choice:** A
**Notes:** The user accepted the recommended split so translation routing and policy remain project-owned while general LLM capabilities stay reusable.

---

## Execution boundary

| Option | Description                                                                                     | Selected |
| ------ | ----------------------------------------------------------------------------------------------- | -------- |
| A      | Use one project-owned dispatch entry point while allowing different execution hosts underneath. | ✓        |
| B      | Force all AI SDK providers through offscreen.                                                   |          |
| C      | Keep each provider on its own execution path.                                                   |          |

**User's choice:** A
**Notes:** The user accepted the recommended hybrid boundary so `webllm` can stay offscreen-specialized while other providers converge on one orchestration seam.

---

## Anylang bridge shape

| Option | Description                                                                 | Selected |
| ------ | --------------------------------------------------------------------------- | -------- |
| A      | Make `anylang` call the unified project translation contract.               | ✓        |
| B      | Keep provider-specific `anylang` translator paths and only swap transports. |          |
| C      | Use a mixed model with partial unification.                                 |          |

**User's choice:** A
**Notes:** The user chose full bridge unification so `anylang` stops owning separate provider request paths.

---

## Migration compatibility

| Option | Description                                                                                | Selected |
| ------ | ------------------------------------------------------------------------------------------ | -------- |
| A      | Preserve current provider ids, settings keys, and diagnostics labels during the migration. | ✓        |
| B      | Rename old providers and settings into new abstract names immediately.                     |          |
| C      | Preserve old names for old providers but use a new naming system only for new ones.        |          |

**User's choice:** A
**Notes:** The user chose outward compatibility first so the foundation phase can avoid mixing contract work with broad naming churn.

---

## the agent's Discretion

- Contract type names and helper module layout.
- Dispatcher module shape under the unified execution entry point.
- Amount of short-lived compatibility glue kept during migration.

## Deferred Ideas

None.

# Phase 16: AnyLang Bridge and Routing Migration - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-04-12T03:47:09Z
**Phase:** 16-AnyLang Bridge and Routing Migration
**Areas discussed:** Bridge ownership, Provider context pinning, Legacy adapter scope

---

## Bridge ownership

| Option | Description                                                                                            | Selected |
| ------ | ------------------------------------------------------------------------------------------------------ | -------- |
| A      | LLM-facing `anylang` adapters become thin contract consumers; project runtime owns provider execution. | ✓        |
| B      | Keep hybrid ownership with some provider request plumbing still inside `anylang`.                      |          |
| C      | Keep current `anylang` LLM request paths and adapt routing around them.                                |          |

**User's choice:** A
**Notes:** The bridge should stop owning provider-specific LLM request logic in `anylang`. Translator-specific metadata and pair support can remain adapter-local, but the unified contract should be the only execution seam.

---

## Provider context pinning

| Option | Description                                                                             | Selected |
| ------ | --------------------------------------------------------------------------------------- | -------- |
| A      | Treat `providerId + transport + baseUrl + model` as a hard pin for a bridge call.       | ✓        |
| B      | Pin only provider family and transport, but allow endpoint/model substitution.          |          |
| C      | Let the unified contract reroute across providers even after adapter context is chosen. |          |

**User's choice:** A
**Notes:** The router still chooses before invocation, and page-level fast fallback may still happen after a hard failure, but the bridge itself must not silently swap providers mid-call.

---

## Legacy adapter scope

| Option | Description                                                                                                             | Selected |
| ------ | ----------------------------------------------------------------------------------------------------------------------- | -------- |
| A      | Limit Phase 16 to LLM-facing bridge/routing migration and keep classic adapters like `libretranslate` separate for now. | ✓        |
| B      | Broaden Phase 16 to normalize classic `anylang` adapters too.                                                           |          |
| C      | Freeze all nonessential adapter cleanup and touch only the minimum bridge points.                                       |          |

**User's choice:** A
**Notes:** Interpreted from the final reply as the third discussed area. Phase 16 stays tightly scoped to the roadmap goal and avoids broad adapter cleanup.

---

## the agent's Discretion

- Exact helper and module boundaries for the new bridge.
- Whether temporary wrappers remain for one migration phase or are removed immediately.
- Whether `anylang` scheduler batching survives temporarily as an implementation detail while project-owned provider identity remains authoritative.

## Deferred Ideas

- Normalize classic `anylang` adapters onto the unified contract in a later phase if the migration proves the seam is stable.
- Broader adapter cleanup beyond LLM-facing migration.

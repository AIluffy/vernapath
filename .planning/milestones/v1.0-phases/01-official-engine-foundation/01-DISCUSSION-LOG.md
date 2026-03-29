# Phase 1: Official Engine Foundation - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-03-28
**Phase:** 1-Official Engine Foundation
**Areas discussed:** Engine Boundary, Model Policy, Placeholder Exit Strategy, Runtime State Contract

---

## Engine Boundary

| Option                        | Description                                                                                                          | Selected |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------- | -------- |
| Thin adapter + runtime facade | Wrap official `MLCEngine` behind a dedicated adapter and keep provider-facing lifecycle in a separate runtime facade | ✓        |
| Direct provider integration   | Replace internals in `webllm-runtime.ts` but keep engine/provider/runtime concerns mixed together                    |          |
| Full task system now          | Introduce task presets and advanced phase-3 abstractions immediately in foundation work                              |          |

**User's choice:** Use the recommended default.
**Resolved decision:** Official `MLCEngine` -> thin engine adapter -> runtime facade.
**Notes:** Chosen to create a reusable foundation for later detection and translation phases without over-expanding scope.

---

## Model Policy

| Option                          | Description                                                              | Selected |
| ------------------------------- | ------------------------------------------------------------------------ | -------- |
| Single configured default model | Keep `preferredWebllmModel` as the only source of truth in Phase 1       | ✓        |
| Per-task model mapping          | Allow different models for detection, translation, or warmup immediately |          |
| Multi-model runtime             | Add multi-model reload/orchestration during foundation work              |          |

**User's choice:** Use the recommended default.
**Resolved decision:** Phase 1 keeps a single user-configurable default model.
**Notes:** This matches existing settings and avoids pulling Phase 1 into multi-model complexity.

---

## Placeholder Exit Strategy

| Option                                  | Description                                                                     | Selected |
| --------------------------------------- | ------------------------------------------------------------------------------- | -------- |
| Remove placeholder from production path | Runtime must represent real engine truth or an accurate non-ready/error state   | ✓        |
| Keep placeholder as silent fallback     | Preserve fake-ready behavior to avoid breaking old flows during migration       |          |
| Hide placeholder behind debug mode      | Continue to rely on it for some local flows while pretending production is real |          |

**User's choice:** Use the recommended default.
**Resolved decision:** Remove placeholder transport from the production path.
**Notes:** Foundation should not continue to simulate readiness once official engine integration begins.

---

## Runtime State Contract

| Option                                      | Description                                                                                                                            | Selected |
| ------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| Explicit lifecycle contract + init progress | Normalize runtime to `unsupported`, `download-required`, `initializing`, `warming-up`, `ready`, `error` and carry progress information | ✓        |
| Minimal old-state compatibility             | Keep `checking`/`ready`/`error` style statuses and infer the rest informally                                                           |          |
| Expand to full host/cache contract now      | Add all future host/cache/service-worker-specific states in Phase 1                                                                    |          |

**User's choice:** Use the recommended default.
**Resolved decision:** Phase 1 establishes the explicit lifecycle contract plus initialization progress.
**Notes:** This gives summaries and later phases a stable foundation without prematurely modeling all Phase 2 concerns.

---

## the agent's Discretion

- Exact helper/module split within `apps/extension/src/lib/ai/runtime/`
- Internal progress payload shape and persistence mechanics
- Exact implementation of status labeling as long as external semantics stay explicit

## Deferred Ideas

- Service worker-backed persistence path
- Per-task / multi-model selection
- Embeddings and reranker support

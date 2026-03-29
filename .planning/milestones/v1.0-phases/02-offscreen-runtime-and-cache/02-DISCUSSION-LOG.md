# Phase 2: Offscreen Runtime and Cache - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-03-28
**Phase:** 02-offscreen-runtime-and-cache
**Areas discussed:** Host ownership, Host lifecycle policy, Cache strategy, Recovery contract

---

## Host ownership

| Option                  | Description                                                                                             | Selected |
| ----------------------- | ------------------------------------------------------------------------------------------------------- | -------- |
| Offscreen-owned engine  | Make the offscreen host the single owner of the live WebLLM engine and route lifecycle/tasks through it | ✓        |
| Shared ownership        | Let UI/runtime/offscreen each create or retain engine access depending on call site                     |          |
| Background-owned engine | Move ownership into background instead of the existing offscreen host surface                           |          |

**User's choice:** Offscreen-owned engine
**Notes:** Default recommendation was accepted to keep heavy WebLLM work off visible surfaces and make later cache/recovery behavior coherent.

---

## Host lifecycle policy

| Option            | Description                                                                                   | Selected |
| ----------------- | --------------------------------------------------------------------------------------------- | -------- |
| Lazy on demand    | Create the offscreen host only when initialization, warmup, or a real WebLLM task requires it | ✓        |
| Eager at startup  | Boot the offscreen host every time the extension starts                                       |          |
| User-managed only | Create the host only from explicit dashboard actions, never from automatic runtime behavior   |          |

**User's choice:** Lazy on demand
**Notes:** Default recommendation was accepted to avoid startup overhead and preserve the project's performance constraint that WebLLM must not drag visible UI.

---

## Cache strategy

| Option                         | Description                                                                                              | Selected |
| ------------------------------ | -------------------------------------------------------------------------------------------------------- | -------- |
| Reuse WebLLM cache             | Trust WebLLM's built-in IndexedDB/model cache and only persist extension-side metadata about cache usage | ✓        |
| Extension-managed mirror cache | Build a second extension-layer cache for model assets and downloads                                      |          |
| No cache semantics             | Treat every host rebuild as a fresh load without cache-aware reporting                                   |          |

**User's choice:** Reuse WebLLM cache
**Notes:** Default recommendation was accepted to avoid duplicating model asset storage logic while still giving the extension enough metadata to explain first load vs cache reuse.

---

## Recovery contract

| Option              | Description                                                                                                    | Selected |
| ------------------- | -------------------------------------------------------------------------------------------------------------- | -------- |
| Verify before ready | Restore snapshots conservatively and require a real host check before claiming `ready` again                   | ✓        |
| Optimistic restore  | Rehydrate `ready` directly from persisted state and correct later only if a task fails                         |          |
| Always cold reset   | Drop all remembered runtime state on restart or host loss and force full reinitialization semantics every time |          |

**User's choice:** Verify before ready
**Notes:** Default recommendation was accepted to preserve Phase 1's truthful-state contract while accommodating MV3 offscreen host reclamation.

---

## the agent's Discretion

- Exact module names and file splits for the offscreen-hosted WebLLM helpers
- Exact snapshot field names for host identity, reconciliation timestamps, and cache hints
- Exact mechanism used to prove host liveness before restoring `ready`

## Deferred Ideas

- Service-worker-hosted WebLLM persistence
- Structured inference task config
- Translation routing policy changes
- Expanded diagnostics UI for later phases

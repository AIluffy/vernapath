# Phase 2: Offscreen Runtime and Cache - Context

**Gathered:** 2026-03-28
**Status:** Ready for planning

<domain>
## Phase Boundary

Move WebLLM's heavy runtime lifecycle into the extension's offscreen host path and formalize cache-aware recovery around that host. This phase delivers host ownership, cache semantics, persisted runtime snapshots, and truthful recovery behavior for WebLLM in MV3. It does not add structured inference task policies, translation routing changes, or service worker persistence.

</domain>

<decisions>
## Implementation Decisions

### Host ownership

- **D-01:** Make the offscreen host the exclusive owner of the live WebLLM engine instance.
- **D-02:** Route `initialize`, `warmup`, `generate`, `retry`, and `unload` through offscreen-hosted execution rather than letting visible UI or generic runtime modules hold their own engine.
- **D-03:** Keep UI surfaces and provider facades as triggers and status readers only; they should not directly create or retain a WebLLM engine.

### Host lifecycle policy

- **D-04:** Use lazy offscreen host creation on demand instead of eagerly booting WebLLM infrastructure at extension startup.
- **D-05:** Creating the offscreen host is allowed when the user explicitly initializes WebLLM, when auto-warmup policy calls for it, or when a WebLLM task genuinely needs execution.
- **D-06:** If the host disappears, recovery should rebuild it only when the next WebLLM action or status reconciliation requires it.

### Cache strategy

- **D-07:** Reuse WebLLM's built-in IndexedDB/model cache as the source of model asset reuse; do not introduce a parallel extension-managed binary cache layer in Phase 2.
- **D-08:** Extension storage should persist cache-aware metadata and runtime milestones, not duplicate model blobs or invent a second model cache protocol.
- **D-09:** Runtime summaries should be able to distinguish between a first load, a cache-assisted reload, and a host rebuild that reused cached assets.

### Recovery contract

- **D-10:** Persist the most recent WebLLM runtime snapshot, including host-related metadata, but never restore directly to `ready` from storage alone.
- **D-11:** After host recreation or extension restart, runtime state must pass through a real host check before claiming `ready` again.
- **D-12:** If no live host can be confirmed, degrade to a truthful non-ready state such as `download-required`, `initializing`, or `error` based on what is actually known.

### the agent's Discretion

- Exact naming and file split for offscreen host helpers, as long as WebLLM ownership is clearly centralized.
- Precise snapshot fields for host identity, cache hints, and reconciliation timestamps.
- Whether host-health verification is modeled as an explicit ping task, a status reconciliation call, or another equivalent offscreen-safe check.

</decisions>

<canonical_refs>

## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Project and phase scope

- `.planning/PROJECT.md` — Product principles, WebLLM upgrade intent, and the offscreen-first constraint
- `.planning/REQUIREMENTS.md` — Phase 2 requirements `CACHE-01` to `CACHE-03`
- `.planning/ROADMAP.md` — Phase 2 goal, success criteria, and plan boundaries
- `.planning/STATE.md` — Current progress, remaining blockers, and carry-forward constraints

### Prior phase decisions

- `.planning/phases/01-official-engine-foundation/01-CONTEXT.md` — Locked Phase 1 decisions about official engine layering, truthful state, and service-worker deferral
- `.planning/phases/01-official-engine-foundation/01-UAT.md` — Verified behavior that Phase 2 must preserve while moving execution into offscreen hosting

### Extension architecture and guardrails

- `apps/extension/AGENTS.md` — Extension-specific layout, Native First guardrails, and verification expectations
- `.planning/codebase/ARCHITECTURE.md` — Browser-context split, offscreen role, provider flow, and shared runtime boundaries
- `.planning/codebase/CONVENTIONS.md` — Module, naming, and state-handling conventions
- `.planning/codebase/STRUCTURE.md` — Expected placement for new runtime, messaging, and provider code
- `README.md` — Product positioning that keeps WebLLM as enhancement rather than a primary path
- `docs/architecture.md` — Existing architecture narrative for background/offscreen/provider orchestration

### Current WebLLM and offscreen integration points

- `apps/extension/src/entrypoints/offscreen/main.ts` — Offscreen runtime entrypoint
- `apps/extension/src/lib/messaging/offscreen-handlers.ts` — Current offscreen task registration and provider bridging
- `apps/extension/src/lib/messaging/protocol.ts` — Existing offscreen task contract shape
- `apps/extension/src/lib/messaging/rpc.ts` — Current UI/background to offscreen request path
- `apps/extension/src/lib/ai/runtime/webllm-runtime.ts` — Current runtime that still owns the engine locally and must be host-aware in Phase 2
- `apps/extension/src/lib/ai/runtime/webllm-engine.ts` — Official WebLLM adapter introduced in Phase 1
- `apps/extension/src/lib/storage/state.ts` — Persisted runtime snapshot storage for WebLLM and related state
- `apps/extension/src/lib/shared/runtime-summary.ts` — Runtime summary aggregator that needs cache/recovery signals
- `apps/extension/src/lib/shared/provider-summary.ts` — Provider-facing summary that must reflect host-backed truth
- `apps/extension/src/lib/translation/providers/wasm-nmt-runtime.ts` — Existing persisted runtime snapshot pattern to reuse as a baseline for host-aware state persistence

</canonical_refs>

<code_context>

## Existing Code Insights

### Reusable Assets

- `apps/extension/src/entrypoints/offscreen/main.ts`: Already provides an offscreen document entrypoint, so Phase 2 can extend the current host rather than inventing a new browser surface.
- `apps/extension/src/lib/messaging/offscreen-handlers.ts`: Already owns provider initialize/warmup and batch translation task handling, making it the natural place to extend WebLLM host ownership.
- `apps/extension/src/lib/messaging/protocol.ts`: Already defines typed offscreen task payloads and results, so additional lifecycle and reconciliation tasks can follow an established contract.
- `apps/extension/src/lib/ai/runtime/webllm-engine.ts`: Already encapsulates official `MLCEngine` calls behind an adapter, so offscreen ownership can be built without exposing raw WebLLM API details elsewhere.
- `apps/extension/src/lib/storage/state.ts`: Already persists WebLLM runtime snapshots and can be expanded with host/cache metadata rather than replaced.
- `apps/extension/src/lib/translation/providers/wasm-nmt-runtime.ts`: Shows the repo's existing pattern for runtime snapshots, initialization tasks, and persisted timestamps.

### Established Patterns

- Heavy provider work belongs in `background`, `offscreen`, or shared `lib` modules, not in visible Svelte surfaces.
- Runtime state is persisted as explicit snapshots in storage and surfaced through summary/read-model layers.
- Messaging contracts are typed, discriminated, and small enough to cross extension boundaries safely.
- Product behavior must degrade gracefully when a provider is unavailable; truthful non-ready state is preferred over optimistic restoration.

### Integration Points

- WebLLM runtime logic must coordinate with offscreen handlers and RPC helpers instead of bypassing the existing background/offscreen pathway.
- Persisted WebLLM snapshot changes must continue flowing through `storage/state.ts` into provider summaries and dashboard runtime summaries.
- Provider readiness checks in `translation/provider-status.ts` and AI provider facades must keep working while the underlying execution owner moves into offscreen hosting.
- Phase 2 should preserve the current dashboard controls for initialize/warmup while changing who performs the work and how readiness is reconciled.

</code_context>

<specifics>
## Specific Ideas

- Keep host ownership narrow and explicit: one live offscreen-backed engine, one truthful snapshot, one recovery path.
- Favor metadata that explains what happened to the runtime, such as "cache reused" or "host rebuilt", over opaque booleans.
- Treat offscreen host loss as a normal MV3 condition to reconcile, not an exceptional edge case to hide.

</specifics>

<deferred>
## Deferred Ideas

- `CreateServiceWorkerMLCEngine` or service-worker-first persistence — still deferred until the offscreen path is proven.
- Per-task generation config and structured inference behavior — Phase 3.
- Translation router policy upgrades and route tracing changes — Phase 4.
- Expanded diagnostics UX and GPU/hardware surfacing beyond what is needed for cache/recovery truth — Phase 5.

</deferred>

---

_Phase: 02-offscreen-runtime-and-cache_
_Context gathered: 2026-03-28_

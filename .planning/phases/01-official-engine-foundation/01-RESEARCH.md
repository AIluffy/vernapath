# Phase 1: Official Engine Foundation - Research

**Researched:** 2026-03-28
**Domain:** WebLLM official engine integration for a Chrome MV3 browser extension
**Confidence:** HIGH

<user_constraints>

## User Constraints (from CONTEXT.md)

**CRITICAL:** If CONTEXT.md exists from $gsd-discuss-phase, copy locked decisions here verbatim. These MUST be honored by the planner.

### Locked Decisions

- Use a three-layer boundary: official WebLLM `MLCEngine` at the bottom, a thin engine adapter in the middle, and a runtime facade above it for provider-facing lifecycle/state operations.
- Keep direct WebLLM API details out of provider/use-case modules. `apps/extension/src/lib/ai/providers/webllm.ts` should talk to the runtime facade, not to raw engine methods.
- Phase 1 should solve more than "dependency swap". The adapter/runtime split must already be reusable by later detection and translation phases.
- Phase 1 supports a single user-configurable default model only, using the existing `preferredWebllmModel` setting as the source of truth.
- Do not introduce per-task model selection, multi-model reload orchestration, or model profiles in this phase.
- The default model setting remains user-visible and persisted through the existing settings/dashboard path.
- Remove placeholder transport from the production path. The runtime should either hold a real official engine instance or expose a truthful non-ready/error state.
- Do not preserve fake-ready behavior just to keep old call sites passing. If the real engine is unavailable, callers should see accurate unsupported/download-required/error semantics.
- Normalize WebLLM runtime state around an explicit lifecycle contract: `unsupported`, `download-required`, `initializing`, `warming-up`, `ready`, and `error`.
- Phase 1 should capture initialization progress in the runtime layer so downstream summaries and controls can reflect meaningful progress instead of a generic "checking" state.
- State persistence remains part of the foundation. The runtime snapshot must stay aligned with real engine truth and never claim readiness when no real engine exists.

### the agent's Discretion

- File naming inside `apps/extension/src/lib/ai/runtime/` as long as it follows existing repo conventions.
- Exact TypeScript shape of progress payloads and internal adapter helpers.
- Whether `initializing` and `warming-up` are stored as distinct runtime fields, derived UI labels, or both, as long as the externally observable contract stays explicit.

### Deferred Ideas (OUT OF SCOPE)

- Per-task or multi-model selection
- `CreateServiceWorkerMLCEngine` persistence path
- Embeddings, reranker, and other non-chat extended capabilities

</user_constraints>

<research_summary>

## Summary

Researched the official WebLLM user docs and the current extension codebase to answer one planning question: how should this repo replace its minimal `CreateMLCEngine` probe with a real, maintainable engine foundation. The official docs establish `MLCEngine` as the central interface for model loading, chat completions, embeddings, utility methods, and GPU information. They also document worker, service worker, and Chrome extension patterns, which maps well onto this repo's existing `background + offscreen + provider summary` architecture.

For this phase, the standard approach is not to spread WebLLM calls across provider/UI modules. Experts keep a single engine abstraction, configure it with `MLCEngineConfig`, and let higher layers consume a stable contract. In this codebase, that means adding a dedicated engine adapter and moving the current mixed concerns out of `webllm-runtime.ts` so provider status, initialization progress, state persistence, and failure semantics all come from one truthful runtime layer.

The main implementation risk is fake readiness. The current placeholder branch can claim a usable runtime even when no official engine exists. Research strongly supports removing that path now, then using explicit lifecycle states plus persisted snapshots so background/offscreen/UI surfaces stay honest even when WebGPU, model downloads, or MV3 lifecycles fail.

**Primary recommendation:** Add `@mlc-ai/web-llm`, wrap the official `MLCEngine` in a thin adapter, expose a runtime facade with explicit lifecycle/progress semantics, and preserve the current settings/storage/offscreen/provider summary integration points.

</research_summary>

<standard_stack>

## Standard Stack

The established libraries/tools for this domain:

### Core

| Library                                                 | Version                             | Purpose                                       | Why Standard                                                                                        |
| ------------------------------------------------------- | ----------------------------------- | --------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| `@mlc-ai/web-llm`                                       | 0.2.x docs baseline (`0.2.82` docs) | Official browser-side WebLLM runtime          | Official docs define `MLCEngine`, worker/service worker helpers, cache backends, and GPU utilities. |
| Existing `WXT` MV3 + offscreen architecture             | repo current                        | Browser extension runtime shell               | Current code already has the right runtime split for WebLLM heavy work.                             |
| Existing `browser.storage.local` state/settings modules | repo current                        | Persist runtime snapshot and model preference | Reuse avoids building a second config/state channel just for WebLLM.                                |

### Supporting

| Library                                                     | Version             | Purpose                                                    | When to Use                                                                            |
| ----------------------------------------------------------- | ------------------- | ---------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| WebLLM `MLCEngineConfig` features                           | 0.2.x docs baseline | `appConfig`, `initProgressCallback`, cache backend control | Use immediately in Phase 1 to expose truthful progress and cache settings.             |
| `CreateWebWorkerMLCEngine` / `CreateServiceWorkerMLCEngine` | 0.2.x docs baseline | Worker-hosted engines                                      | Research-relevant now; implementation-relevant later if offscreen proves insufficient. |
| Existing dashboard/provider summaries                       | repo current        | Runtime observability                                      | Use immediately so Phase 1 state/progress is visible.                                  |

### Alternatives Considered

| Instead of               | Could Use                                 | Tradeoff                                                                                                     |
| ------------------------ | ----------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Official package import  | Continue probing global `CreateMLCEngine` | Lower short-term change, but poor dependency control and hard-to-trust lifecycle behavior.                   |
| Offscreen-hosted runtime | Service worker runtime now                | Service worker can improve persistence later, but adds lifecycle complexity before the foundation is stable. |
| Single configured model  | Multi-model runtime in Phase 1            | More flexible later, but distracts from lifecycle truth and increases reload complexity now.                 |

**Installation:**

```bash
vp add -F extension @mlc-ai/web-llm
```

</standard_stack>

<architecture_patterns>

## Architecture Patterns

### Recommended Project Structure

```text
apps/extension/src/lib/ai/
├── runtime/
│   ├── webllm-engine.ts      # Official MLCEngine adapter
│   ├── webllm-runtime.ts     # Provider-facing lifecycle facade
│   └── webllm-progress.ts    # Progress normalization helpers (optional)
├── providers/
│   └── webllm.ts             # Provider contract, delegates to runtime facade
apps/extension/src/lib/storage/
├── settings.ts               # Existing preferred model + toggles
└── state.ts                  # Existing persisted runtime snapshot
apps/extension/src/lib/messaging/
└── offscreen-handlers.ts     # Existing host bridge preserved for future phases
```

### Pattern 1: Adapter + Facade Split

**What:** Put raw official engine interaction in a dedicated adapter, then expose lifecycle/status methods from a runtime facade.
**When to use:** When multiple callers need the same engine truth, but should not depend on raw WebLLM APIs.
**Example:**

```typescript
// Repository-adapted pattern based on official MLCEngine docs
export interface WebLlmEngineAdapter {
  load(modelId: string): Promise<void>;
  unload(): Promise<void>;
  getGpuInfo(): Promise<{ vendor?: string; maxBufferBytes?: number }>;
  createChatCompletion(request: Record<string, unknown>): Promise<unknown>;
}

export interface WebLlmRuntimeFacade {
  getState(modelId?: string): Promise<StoredWebLlmRuntimeState>;
  initialize(modelId: string): Promise<StoredWebLlmRuntimeState>;
  warmup(modelId: string): Promise<StoredWebLlmRuntimeState>;
  reset(modelId?: string): Promise<StoredWebLlmRuntimeState>;
}
```

### Pattern 2: Persisted Runtime Snapshot as Source of Cross-Surface Truth

**What:** Persist the normalized runtime snapshot whenever lifecycle state changes.
**When to use:** MV3 apps with multiple surfaces and recoverable background lifecycles.
**Example:**

```typescript
// Repository-adapted pattern using existing state storage
async function persistSnapshot(
  patch: Partial<StoredWebLlmRuntimeState>,
): Promise<StoredWebLlmRuntimeState> {
  const current = (await getStoredWebLlmRuntimeState()) ?? {
    state: "unsupported",
    model: "",
    supported: false,
    transport: "none",
    updatedAt: new Date().toISOString(),
  };

  const next = {
    ...current,
    ...patch,
    updatedAt: new Date().toISOString(),
  };

  await setStoredWebLlmRuntimeState(next);
  return next;
}
```

### Pattern 3: Explicit Progress Normalization

**What:** Convert official engine init progress callbacks into repo-specific runtime snapshot fields.
**When to use:** Model downloads or warmup can take noticeable time and user-facing summaries already exist.
**Example:**

```typescript
// Repository-adapted pattern using official initProgressCallback semantics
function toRuntimeProgress(progress: {
  progress?: number;
  text?: string;
}): Pick<StoredWebLlmRuntimeState, "state" | "progress" | "progressLabel"> {
  return {
    state: "initializing",
    progress: typeof progress.progress === "number" ? progress.progress : undefined,
    progressLabel: progress.text?.trim() || "Initializing WebLLM",
  };
}
```

### Anti-Patterns to Avoid

- **Mixed engine/provider/runtime module:** Keeping raw engine calls, placeholder logic, persistence, and provider-facing APIs in one file makes later phases much harder.
- **Fake fallback transport:** A placeholder that pretends to be ready prevents accurate routing, diagnostics, and future validation.
- **UI-owned readiness truth:** Dashboard or summary modules should render runtime state, not invent it.

</architecture_patterns>

<dont_hand_roll>

## Don't Hand-Roll

Problems that look simple but have existing solutions:

| Problem                      | Don't Build                                               | Use Instead                                                      | Why                                                                                                             |
| ---------------------------- | --------------------------------------------------------- | ---------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| Engine lifecycle contract    | Custom ad hoc `create / maybe create / fake create` logic | Official `MLCEngine` + explicit adapter methods                  | Official docs already define `reload`, `unload`, and utility methods; custom implicit lifecycle tends to drift. |
| Model loading progress       | Homemade polling or guessed loading labels                | `initProgressCallback` from `MLCEngineConfig`                    | Official callback already exposes meaningful init progress.                                                     |
| GPU capability introspection | Browser-specific guesswork                                | Official `getGPUVendor()` and `getMaxStorageBufferBindingSize()` | Keeps diagnostics grounded in the actual runtime engine.                                                        |
| Cross-surface runtime truth  | Separate state booleans scattered in UI/provider modules  | Existing persisted extension state snapshot                      | This repo already has a state store suited for it.                                                              |

**Key insight:** The repo should hand-roll its integration boundary, not the engine lifecycle itself. Official WebLLM already defines the core lifecycle and capability surface; the real work is translating that into the extension's provider/offscreen/storage architecture.

</dont_hand_roll>

<common_pitfalls>

## Common Pitfalls

### Pitfall 1: Ready State Without Real Engine

**What goes wrong:** Provider status says ready even though only placeholder behavior exists.
**Why it happens:** Transitional fallbacks are treated as compatible with production semantics.
**How to avoid:** Delete placeholder readiness from the main path and make every ready state come from a real official engine instance.
**Warning signs:** Returned text is synthetic, runtime has no real GPU/model info, or unload/reload semantics do not exist.

### Pitfall 2: Lifecycle Drift Between Runtime and UI

**What goes wrong:** Provider summary or dashboard shows stale status after background lifecycle changes.
**Why it happens:** State is derived separately in multiple modules instead of flowing from one persisted snapshot.
**How to avoid:** Persist every meaningful runtime transition and let summary modules render from that snapshot.
**Warning signs:** Refreshing dashboard changes WebLLM status unexpectedly or "ready" survives host teardown.

### Pitfall 3: Overbuilding Phase 1

**What goes wrong:** Foundation planning balloons into multi-model routing, service worker persistence, or task-specific execution policy.
**Why it happens:** Once official APIs are visible, it's tempting to design the full future runtime at once.
**How to avoid:** Keep Phase 1 focused on truthful lifecycle, model setting reuse, and provider contract stability.
**Warning signs:** Planner tasks mention embeddings, service worker persistence, or per-task model selection.

</common_pitfalls>

<code_examples>

## Code Examples

Verified patterns from official sources:

### Engine creation with configuration

```typescript
// Repository-adapted example informed by WebLLM API Reference
import { CreateMLCEngine } from "@mlc-ai/web-llm";

const engine = await CreateMLCEngine(modelId, {
  appConfig: {
    cacheBackend: "indexeddb",
  },
  initProgressCallback: (progress) => {
    // normalize into persisted runtime snapshot
    void persistSnapshot({
      state: "initializing",
      progress: progress.progress,
      progressLabel: progress.text,
    });
  },
});
```

### Reload and unload at the adapter boundary

```typescript
// Repository-adapted example informed by WebLLM API Reference
async function reloadModel(adapter: WebLlmEngineAdapter, modelId: string) {
  await persistSnapshot({ state: "initializing", model: modelId, lastError: undefined });
  await adapter.load(modelId);
  return persistSnapshot({
    state: "ready",
    model: modelId,
    initializedAt: new Date().toISOString(),
  });
}

async function unloadModel(adapter: WebLlmEngineAdapter) {
  await adapter.unload();
  return persistSnapshot({
    state: "download-required",
    transport: "none",
    initializedAt: undefined,
    warmedUpAt: undefined,
  });
}
```

### GPU diagnostics capture

```typescript
// Repository-adapted example informed by WebLLM API Reference
async function readGpuDiagnostics(adapter: WebLlmEngineAdapter) {
  const info = await adapter.getGpuInfo();
  return persistSnapshot({
    gpuVendor: info.vendor,
    maxStorageBufferBindingSize: info.maxBufferBytes,
  });
}
```

</code_examples>

<sota_updates>

## State of the Art (2024-2025)

| Old Approach                                         | Current Approach                                                                 | When Changed         | Impact                                                                                                        |
| ---------------------------------------------------- | -------------------------------------------------------------------------------- | -------------------- | ------------------------------------------------------------------------------------------------------------- |
| Minimal browser demos centered on one-off generation | Official `MLCEngine` lifecycle + OpenAI-style request semantics + worker options | By WebLLM 0.2.x docs | Foundation planning should target the engine interface, not a one-off demo wrapper.                           |
| Cache API-only assumptions                           | Configurable cache backend (`indexeddb`, experimental cross-origin)              | WebLLM 0.2.x docs    | Extension planning can reason explicitly about cache backend instead of treating caching as opaque.           |
| Treat worker support as app-specific plumbing        | Official worker/service worker helpers                                           | WebLLM 0.2.x docs    | The repo can defer service worker persistence, but should not model workers as bespoke unsupported territory. |

**New tools/patterns to consider:**

- `MLCEngineConfig.initProgressCallback` for truthful initialization UX and state persistence
- Official GPU utility methods for diagnostics rather than heuristic browser checks alone

**Deprecated/outdated:**

- Placeholder-ready runtime behavior — outdated for a production foundation phase
- Treating WebLLM integration as only `chat.completions.create()` — too narrow for lifecycle and diagnostics work

</sota_updates>

<validation_architecture>

## Validation Architecture

Phase 1 does not need a large test framework expansion, but it does need fast feedback around type safety, bundle integrity, and truthful runtime-state semantics.

### Validation strategy

- Use `vp run extension#check` as the fast gate after every meaningful runtime/provider/state change.
- Use `vp run extension#build` as the integration gate after changes that touch entrypoints, messaging, or package wiring.
- Add focused unit-style coverage only if the repo already supports a lightweight path during execution; otherwise, use grep-verifiable acceptance criteria on runtime state transitions plus the existing check/build commands.

### What must be validated

- The extension still type-checks after introducing `@mlc-ai/web-llm` and adapter types.
- Runtime status transitions are explicit in code and persisted state shape.
- Placeholder transport no longer remains on the production path.
- Provider-facing APIs still resolve the configured model and produce truthful error states.
- Dashboard/offscreen integration points still compile against the new runtime contract.

### Recommended execution-time checks

- Quick check: `vp run extension#check`
- Full integration check: `vp run extension#build`
- Targeted grep checks:
  - `apps/extension/src/lib/ai/runtime/webllm-runtime.ts` no longer contains placeholder-ready production behavior
  - runtime snapshot type includes explicit lifecycle/progress fields
  - `apps/extension/src/lib/ai/providers/webllm.ts` delegates through runtime facade boundaries rather than raw engine calls

</validation_architecture>

<open_questions>

## Open Questions

1. **Which exact installable package version should Phase 1 pin?**
   - What we know: Official docs are at `0.2.82`, but installation must be verified against the currently published npm package at implementation time.
   - What's unclear: The newest stable npm version available to this repo on planning day.
   - Recommendation: Treat package version verification as an explicit setup task in the first plan.

2. **Should progress fields extend `StoredWebLlmRuntimeState` directly or be derived from a separate snapshot shape?**
   - What we know: Current snapshot only tracks state/model/support/error/timestamps/transport.
   - What's unclear: The cleanest shape for progress percentage/text without overloading downstream consumers.
   - Recommendation: Decide at implementation time inside the adapter/runtime task, but require an externally visible progress contract either way.

</open_questions>

<sources>
## Sources

### Primary (HIGH confidence)

- [WebLLM API Reference](https://webllm.mlc.ai/docs/user/api_reference.html) - checked `MLCEngine`, model loading, `unload`, generation config, utility methods, GPU information
- [Advanced Use Cases](https://webllm.mlc.ai/docs/user/advanced_usage.html) - checked workers, service workers, Chrome extension guidance, cache backends, token behavior
- Local repo files:
  - `apps/extension/src/lib/ai/runtime/webllm-runtime.ts`
  - `apps/extension/src/lib/ai/providers/webllm.ts`
  - `apps/extension/src/lib/storage/settings.ts`
  - `apps/extension/src/lib/storage/state.ts`
  - `apps/extension/src/lib/messaging/offscreen-handlers.ts`
  - `apps/extension/src/lib/shared/runtime-summary.ts`
  - `apps/extension/src/lib/shared/provider-summary.ts`

### Secondary (MEDIUM confidence)

- [@mlc-ai/web-llm package page](https://www.npmjs.com/package/%40mlc-ai/web-llm/v/0.2.34?activeTab=versions) - confirms package availability, but exact current version still needs install-time verification

### Tertiary (LOW confidence - needs validation)

- None

</sources>

<metadata>
## Metadata

**Research scope:**

- Core technology: Official WebLLM engine lifecycle in extension context
- Ecosystem: WebLLM engine config, worker/service worker guidance, cache backends
- Patterns: Adapter/facade split, persisted runtime snapshots, explicit progress handling
- Pitfalls: Fake readiness, lifecycle drift, overbuilding foundation scope

**Confidence breakdown:**

- Standard stack: HIGH - directly grounded in official WebLLM docs and current repo architecture
- Architecture: HIGH - based on current extension boundaries and documented official engine capabilities
- Pitfalls: HIGH - strongly evidenced by current placeholder implementation and MV3 lifecycle realities
- Code examples: HIGH - adapted directly from documented engine concepts and repo integration points

**Research date:** 2026-03-28
**Valid until:** 2026-04-27 (30 days - stable enough for current planning, but package version should be rechecked at execution time)
</metadata>

---

_Phase: 01-official-engine-foundation_
_Research completed: 2026-03-28_
_Ready for planning: yes_

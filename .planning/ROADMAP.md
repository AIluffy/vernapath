# Roadmap: Page Language Switcher WebLLM Upgrade

## Overview

这一轮路线图的目标是在现有浏览器扩展架构内，把 WebLLM 从“可选占位 provider”升级成“正式增强 runtime”。顺序上先补 foundation 和 host/cache，再把 structured detection、translation routing、diagnostics 逐层接回产品，确保始终不破坏 `Native First`。

## Phases

**Phase Numbering:**

- Integer phases (1, 2, 3): Planned milestone work
- Decimal phases (2.1, 2.2): Urgent insertions (marked with INSERTED)

- [x] **Phase 1: Official Engine Foundation** - Replace the placeholder-style WebLLM hookup with an official MLCEngine-based runtime core.
- [x] **Phase 2: Offscreen Runtime and Cache** - Move heavy WebLLM tasks into the host layer and formalize cache/recovery behavior.
- [x] **Phase 3: Structured Inference Integration** - Use real WebLLM generation capabilities for detection tasks without introducing chat flows.
- [x] **Phase 4: Translation Routing Upgrade** - Integrate WebLLM into guarded translation fallback policy and route tracing.
- [ ] **Phase 5: Diagnostics and Hardening** - Expose hardware/runtime visibility and verify the full enhancement path end to end.

## Phase Details

### Phase 1: Official Engine Foundation

**Goal**: Build a production-grade WebLLM runtime core based on the official engine interface.
**Depends on**: Nothing (first phase)
**Requirements**: [RUNTIME-01, RUNTIME-02, RUNTIME-03]
**UI hint**: no
**Success Criteria** (what must be TRUE):

1. User can initialize the configured WebLLM model and see a truthful runtime state transition from not-ready to ready or error.
2. Runtime can reload or unload the active model without leaving stale persisted state behind.
3. WebLLM failures never block native switching or non-WebLLM fallback behavior.
   **Plans**: 2 plans

Plans:

- [x] 01-01: Add the official WebLLM dependency and introduce an engine adapter around `MLCEngine`.
- [x] 01-02: Rebuild the WebLLM runtime state machine and provider contract around real lifecycle events.

### Phase 2: Offscreen Runtime and Cache

**Goal**: Host heavy WebLLM work off the visible UI and make cache/recovery behavior explicit.
**Depends on**: Phase 1
**Requirements**: [CACHE-01, CACHE-02, CACHE-03]
**UI hint**: no
**Success Criteria** (what must be TRUE):

1. WebLLM init, warmup, retry, and generation tasks execute through offscreen or worker-backed flows rather than visible UI surfaces.
2. Subsequent model loads can reuse local cache instead of behaving like a first-time download every run.
3. Persisted runtime snapshots remain aligned with real engine state after retries or host recreation.
   **Plans**: 2 plans

Plans:

- [x] 02-01: Extend offscreen task contracts to cover the full WebLLM runtime lifecycle.
- [x] 02-02: Add cache configuration, persisted runtime snapshots, and host recovery checks.

### Phase 3: Structured Inference Integration

**Goal**: Make WebLLM genuinely useful for structured detection workflows while preserving product boundaries.
**Depends on**: Phase 2
**Requirements**: [INFER-01, INFER-02, INFER-03]
**UI hint**: no
**Success Criteria** (what must be TRUE):

1. `llm-detection` can request structured WebLLM output and safely recover when output is malformed.
2. Detection and related tasks can choose task-appropriate generation settings without exposing a chat product surface.
3. No new chat UI, multi-turn session state, or assistant-style flows are introduced.
   **Plans**: 2 plans

Plans:

- [x] 03-01: Add task-oriented WebLLM presets and structured generation helpers.
- [x] 03-02: Upgrade `llm-detection` to use structured WebLLM results with guarded fallback normalization.

### Phase 4: Translation Routing Upgrade

**Goal**: Bring WebLLM back into translation fallback as a controlled enhancement rather than an unconditional path.
**Depends on**: Phase 3
**Requirements**: [ROUTE-01, ROUTE-02]
**UI hint**: no
**Success Criteria** (what must be TRUE):

1. Router chooses WebLLM only when readiness, startup mode, and task policy allow it.
2. Route traces can explain why WebLLM was selected, skipped, or downgraded.
3. Native switching and deterministic fallbacks still win whenever they should.
   **Plans**: 2 plans

Plans:

- [x] 04-01: Add task-aware WebLLM routing policy to the translation router and provider status pipeline.
- [x] 04-02: Integrate WebLLM translation execution with fallback-safe traces and recovery behavior.

### Phase 5: Diagnostics and Hardening

**Goal**: Make the upgraded WebLLM layer observable, explainable, and ready for follow-on planning.
**Depends on**: Phase 4
**Requirements**: [OBS-01, OBS-02]
**UI hint**: yes
**Success Criteria** (what must be TRUE):

1. Dashboard/provider summary surfaces model, transport/host, status, errors, and latest runtime milestones.
2. Hardware diagnostics can explain when current device capabilities constrain WebLLM usage.
3. Verification covers init, recovery, detection integration, translation routing, and downgrade behavior.
   **Plans**: 2 plans

Plans:

- [ ] 05-01: Expand provider/runtime summaries and dashboard controls for the new WebLLM runtime contract.
- [ ] 05-02: Add verification steps for supported, unsupported, and degraded WebLLM scenarios.

## Progress

**Execution Order:**
Phases execute in numeric order: 1 -> 2 -> 3 -> 4 -> 5

| Phase                               | Plans Complete | Status      | Completed  |
| ----------------------------------- | -------------- | ----------- | ---------- |
| 1. Official Engine Foundation       | 2/2            | Complete    | 2026-03-28 |
| 2. Offscreen Runtime and Cache      | 2/2            | Complete    | 2026-03-28 |
| 3. Structured Inference Integration | 2/2            | Complete    | 2026-03-29 |
| 4. Translation Routing Upgrade      | 2/2            | Complete    | 2026-03-29 |
| 5. Diagnostics and Hardening        | 0/2            | Not started | -          |

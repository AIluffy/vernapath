# Roadmap: Page Language Switcher AI SDK LLM Unification

## Milestones

- ✅ **v1.0 WebLLM Upgrade** — Phases 1-5 (shipped 2026-03-29) — [Archive](/Users/zhangxueai/Projects/idea/translate/.planning/milestones/v1.0-ROADMAP.md)
- ✅ **v1.1 Provider Expansion** — Phases 6-12 (shipped 2026-04-08) — [Archive](/Users/zhangxueai/Projects/idea/translate/.planning/milestones/v1.1-ROADMAP.md)
- 🚧 **v1.2 AI SDK LLM Unification** — Phases 13-17 (initialized 2026-04-10)

## Overview

这一轮路线图的目标是在不破坏 `Native First` 的前提下，把扩展内所有 LLM-facing provider 接入统一收拢到 AI SDK provider abstraction，再用一个项目自有的 translation contract 同时服务应用 runtime 与 `anylang`。顺序上先做 contract 和 provider registry 收敛，再迁移本地与浏览器端 provider，随后接入 gateway / LM Studio，最后再完成 `anylang` bridge、诊断面和验证收口。

## Archived Milestones

<details>
<summary>✅ v1.1 Provider Expansion (Phases 6-12) — SHIPPED 2026-04-08</summary>

- [x] Phase 6: Provider Runtime Foundation (2/2 plans) — completed 2026-04-05
- [x] Phase 7: AnyLang Adapter Integration (2/2 plans) — completed 2026-04-05
- [x] Phase 8: DOM Translation Engine Integration (2/2 plans) — completed 2026-04-05
- [x] Phase 9: Provider UX, Security, and Policy (2/2 plans) — completed 2026-04-06
- [x] Phase 10: Diagnostics and Verification (2/2 plans) — completed 2026-04-06
- [x] Phase 11: Phase 7 Verification Backfill (1/1 plans) — completed 2026-04-08
- [x] Phase 12: Real-Page DOM Flow Closeout (1/1 plans) — completed 2026-04-08

</details>

## Phases

**Phase Numbering:**

- Integer phases (13, 14, 15): Planned milestone work
- Decimal phases (13.1, 13.2): Urgent insertions (marked with INSERTED)

- [x] **Phase 13: Unified AI SDK Contract Foundation** - Define the single LLM-facing contract, provider abstraction, and policy-preserving runtime seam.
- [x] **Phase 14: Local and Browser Provider Migration** - Move Ollama and WebLLM onto AI SDK providers without regressing local or browser fallback behavior. (completed 2026-04-11)
- [x] **Phase 15: Gateway and LM Studio Provider Expansion** - Add AI Gateway and LM Studio as first-class providers within existing settings and routing flows. (completed 2026-04-11)
- [x] **Phase 16: AnyLang Bridge and Routing Migration** - Rewire `anylang` and the fallback pipeline to call the unified translation contract rather than provider-specific LLM paths. (completed 2026-04-12)
- [x] **Phase 17: Diagnostics and Verification Closeout** - Make the AI SDK-backed runtime fully explainable and verified in the existing surfaces. (completed 2026-04-12)
- [x] **Phase 18: Milestone Verification Backfill** - Backfill missing phase verification artifacts and reconcile requirement evidence for the unified contract and guardrail requirements. (completed 2026-04-13)
- [x] **Phase 19: Live Provider UAT Closure** - Record live provider endpoint UAT for Ollama, WebLLM, Gateway, and LM Studio so milestone evidence is archive-ready. (completed 2026-04-14)

## Phase Details

### Phase 13: Unified AI SDK Contract Foundation

**Goal**: Establish the project-owned contract that hides provider-specific AI SDK details from the rest of the runtime.
**Depends on**: Nothing (first phase this milestone)
**Requirements**: [TRANS-01, TRANS-02, CONF-03]
**UI hint**: no
**Success Criteria** (what must be TRUE):

1. Runtime exposes one project-owned translation contract for single-text and batch translation, independent of concrete AI SDK providers.
2. Existing `Native First`, remote opt-in, and transport-policy rules continue to gate provider participation after the contract shift.
3. Provider registry, settings seams, and offscreen or background execution boundaries can call the new contract without circular ownership.
   **Plans**: 2 plans

Plans:

- [x] 13-01: Define the unified AI SDK provider contract, request and response shape, and runtime ownership boundaries.
- [x] 13-02: Refactor registry, settings, and policy entry points to depend on the unified contract instead of provider-specific LLM hooks.

### Phase 14: Local and Browser Provider Migration

**Goal**: Replace custom local and browser provider implementations with AI SDK-backed Ollama and Browser AI WebLLM adapters.
**Depends on**: Phase 13
**Requirements**: [AISDK-01, AISDK-02, COMP-01]
**UI hint**: no
**Success Criteria** (what must be TRUE):

1. Ollama fallback translation runs through AI SDK `ollama-ai-provider-v2` with equivalent endpoint and model configurability.
2. Browser-side WebLLM fallback translation runs through the AI SDK Browser AI provider while preserving offscreen and lifecycle boundaries.
3. Existing non-LLM fallbacks such as `wasm-nmt` continue to execute without regression during and after the migration.
   **Plans**: 2 plans

Plans:

- [x] 14-01: Introduce AI SDK-backed Ollama and Browser AI WebLLM providers behind the unified contract.
- [x] 14-02: Migrate existing runtime call sites, state snapshots, and compatibility checks off the custom Ollama and WebLLM implementations.

### Phase 15: Gateway and LM Studio Provider Expansion

**Goal**: Add cloud and OpenAI-compatible provider paths that fit the same contract and settings model.
**Depends on**: Phase 14
**Requirements**: [AISDK-03, AISDK-04, CONF-01]
**UI hint**: yes
**Success Criteria** (what must be TRUE):

1. AI Gateway can be enabled and configured as a provider for supported remote models under the existing privacy and transport guardrails.
2. LM Studio can be enabled and configured as a local OpenAI-compatible provider through the same provider settings model.
3. Gateway and LM Studio expose the endpoint and model configuration needed for real use without introducing a separate settings subsystem.
   **Plans**: 2 plans

Plans:

- [x] 15-01: Add AI Gateway and LM Studio provider implementations plus provider-specific settings fields.
- [x] 15-02: Integrate new providers into routing, summaries, and provider ordering without weakening local-first defaults.

### Phase 16: AnyLang Bridge and Routing Migration

**Goal**: Make `anylang` and the fallback router consume the unified contract instead of separate LLM request implementations.
**Depends on**: Phase 15
**Requirements**: [ANYL-01, ANYL-02, TRANS-03]
**UI hint**: no
**Success Criteria** (what must be TRUE):

1. `anylang` adapters can translate through the unified contract without maintaining their own provider-specific LLM request paths.
2. Model, endpoint, and provider context survive the bridge between `anylang`, routing, batching, and cache identity.
3. Provider routing, settings, cache identity, and route traces remain correct after the contract migration.
   **Plans**: 2 plans

Plans:

- [x] 16-01: Build the `anylang` bridge onto the unified translation contract and preserve provider context flow.
- [x] 16-02: Migrate routing, batching, and cache identity to the new call path and remove obsolete provider-specific seams.

### Phase 17: Diagnostics and Verification Closeout

**Goal**: Close the milestone with provider-aware diagnostics and end-to-end verification for the AI SDK-backed runtime.
**Depends on**: Phase 16
**Requirements**: [CONF-02, COMP-02]
**UI hint**: yes
**Success Criteria** (what must be TRUE):

1. Existing dashboard and diagnostics surfaces explain readiness, selected provider, and failure reasons for all AI SDK-backed providers.
2. Fallback translation, restore, and offscreen execution flows are verified end to end with AI SDK-backed providers enabled.
3. Milestone validation clearly distinguishes provider contract regressions from expected policy-based skips or degraded routes.
   **Plans**: 2 plans

Plans:

- [x] 17-01: Extend diagnostics, provider summaries, and route-trace surfaces for the new AI SDK-backed provider set.
- [x] 17-02: Add milestone verification coverage for fallback, restore, offscreen, and provider-selection behavior after migration.

### Phase 18: Milestone Verification Backfill

**Goal**: Close the milestone evidence gaps left by missing phase-level verification artifacts and stale requirement tracking for the unified contract and guardrail work.
**Depends on**: Phase 17
**Requirements**: [TRANS-01, TRANS-02, CONF-03]
**UI hint**: no
**Gap Closure:** Closes gaps from audit
**Success Criteria** (what must be TRUE):

1. Phase 13 and Phase 15 have explicit verification artifacts or equivalent milestone-close evidence that proves their shipped work.
2. Requirement evidence for the unified translation contract and guardrail requirements is explicit enough that milestone audit no longer marks them partial.
3. `REQUIREMENTS.md` traceability and completion state match the actual verification evidence instead of stale unchecked rows.
   **Plans**: 2 plans

Plans:

- [x] 18-01: Backfill verification artifacts for the unified contract and provider expansion phases.
- [x] 18-02: Reconcile milestone requirement evidence and requirement-state tracking with the new verification artifacts.

### Phase 19: Live Provider UAT Closure

**Goal**: Record archive-ready live provider verification for Ollama, Browser AI WebLLM, AI Gateway, and LM Studio.
**Depends on**: Phase 18
**Requirements**: [AISDK-01, AISDK-02, AISDK-03, AISDK-04]
**UI hint**: yes
**Gap Closure:** Closes gaps from audit
**Success Criteria** (what must be TRUE):

1. Live Ollama and Browser AI WebLLM runtime checks are recorded with explicit pass/fail evidence.
2. Live Gateway and LM Studio translation checks are recorded with explicit pass/fail evidence.
3. Milestone audit artifacts can point to final live-provider UAT evidence rather than open manual-verification dependencies.
   **Plans**: 3 plans

Plans:

- [x] 19-01: Create and run provider-specific human UAT for Ollama and Browser AI WebLLM.
- [x] 19-02: Create and run provider-specific human UAT for AI Gateway and LM Studio and link the outcomes into milestone evidence.
- [x] 19-03: Create the final archive-close verification handoff and reconcile the live UAT evidence into milestone traceability and audit state.

## Current Focus

- `v1.2 AI SDK LLM Unification` is in progress.
- Phase 13 completed on 2026-04-11 with both plans verified.
- Phase 14 completed on 2026-04-11 with both plans executed, automated checks passing, and human verification approved.
- Phase 15 completed on 2026-04-11 with both plans executed, verified, and committed.
- Phase 16 completed on 2026-04-12 with both plans executed, verified, and committed.
- Phase 17 completed on 2026-04-12 with both plans executed, verified, and human UAT approved.
- Next step is to discuss, plan, or execute Phase 19 `live provider uat closure`.

## Progress

**Execution Order:**
Phases execute in numeric order: 13 -> 14 -> 15 -> 16 -> 17 -> 18 -> 19

| Phase                                        | Plans Complete | Status    | Completed  |
| -------------------------------------------- | -------------- | --------- | ---------- |
| 13. Unified AI SDK Contract Foundation       | 2/2            | Completed | 2026-04-11 |
| 14. Local and Browser Provider Migration     | 2/2            | Completed | 2026-04-11 |
| 15. Gateway and LM Studio Provider Expansion | 2/2            | Complete  | 2026-04-12 |
| 16. AnyLang Bridge and Routing Migration     | 2/2            | Complete  | 2026-04-12 |
| 17. Diagnostics and Verification Closeout    | 2/2            | Complete  | 2026-04-12 |
| 18. Milestone Verification Backfill          | 2/2            | Complete  | 2026-04-13 |
| 19. Live Provider UAT Closure                | 3/3            | Complete  | 2026-04-14 |

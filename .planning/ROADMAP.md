# Roadmap: Page Language Switcher Provider Expansion

## Milestones

- ✅ **v1.0 WebLLM Upgrade** — Phases 1-5 (shipped 2026-03-29) — [Archive](/Users/zhangxueai/Projects/idea/translate/.planning/milestones/v1.0-ROADMAP.md)
- 🚧 **v1.1 Provider Expansion** — Phases 6-12 (initialized 2026-04-05, gap closure added 2026-04-07)

## Overview

这一轮路线图的目标是在现有浏览器扩展架构内，把 translation fallback 从少数硬编码 provider 升级成可插拔 runtime，并把 DOM 翻译引擎从手工文本节点回填升级成更稳定的 persistent engine。顺序上先做 provider runtime foundation，再接 `anylang` adapters，再接 `domtranslator`，最后收口到 provider UX、安全策略、诊断与验证，确保始终不破坏 `Native First`。

## Archived Milestone

<details>
<summary>✅ v1.0 WebLLM Upgrade (Phases 1-5) — SHIPPED 2026-03-29</summary>

- [x] Phase 1: Official Engine Foundation (2/2 plans) — completed 2026-03-28
- [x] Phase 2: Offscreen Runtime and Cache (2/2 plans) — completed 2026-03-29
- [x] Phase 3: Structured Inference Integration (2/2 plans) — completed 2026-03-29
- [x] Phase 4: Translation Routing Upgrade (2/2 plans) — completed 2026-03-29
- [x] Phase 5: Diagnostics and Hardening (2/2 plans) — completed 2026-03-29

</details>

## Phases

**Phase Numbering:**

- Integer phases (6, 7, 8): Planned milestone work
- Decimal phases (6.1, 6.2): Urgent insertions (marked with INSERTED)

- [x] **Phase 6: Provider Runtime Foundation** - Replace the hard-coded provider model with a transport-aware translation runtime. (completed 2026-04-05)
- [x] **Phase 7: AnyLang Adapter Integration** - Add `anylang` translators and batching primitives behind curated provider adapters. (completed 2026-04-05)
- [x] **Phase 8: DOM Translation Engine Integration** - Introduce `domtranslator` as the persistent page-translation engine. (completed 2026-04-05)
- [x] **Phase 9: Provider UX, Security, and Policy** - Expand settings, setup guidance, and routing policy for dynamic providers. (completed 2026-04-06)
- [x] **Phase 10: Diagnostics and Verification** - Make the new runtime explainable, testable, and ready for rollout. (completed 2026-04-06)
- [x] **Phase 11: Phase 7 Verification Backfill** - Backfill standard verification artifacts for curated `anylang` integration so milestone audit can consume Phase 7 normally. (gap closure) (completed 2026-04-08)
- [ ] **Phase 12: Real-Page DOM Flow Closeout** - Close the remaining real-page dynamic DOM and restore-original verification flows for milestone sign-off. (gap closure)

## Phase Details

### Phase 6: Provider Runtime Foundation

**Goal**: Build a shared translation runtime that no longer assumes a fixed provider set.
**Depends on**: Nothing (first phase this milestone)
**Requirements**: [PRV-01, PRV-02, PRV-03]
**UI hint**: no
**Success Criteria** (what must be TRUE):

1. Translation providers can be registered through a shared contract rather than hard-coded unions spread across settings, router, protocol, and summary code.
2. Provider metadata includes execution transport, status/capability fields, and setup requirements that routing and UI can consume consistently.
3. Existing `ollama / wasm-nmt / webllm` behaviors still work through the new runtime contract.
   **Plans**: 2 plans

Plans:

- [x] 06-01: Introduce the shared translation provider contract, registry, status model, and transport metadata.
- [x] 06-02: Migrate existing providers, settings normalization, protocol types, and summary options off the old hard-coded provider unions.

### Phase 7: AnyLang Adapter Integration

**Goal**: Add curated `anylang`-backed providers and batch translation execution without duplicating app routing logic.
**Depends on**: Phase 6
**Requirements**: [TRN-01, TRN-02, TRN-03]
**UI hint**: no
**Success Criteria** (what must be TRUE):

1. At least one classic translator and one LLM-backed translator can run through `anylang` provider adapters under the shared runtime.
2. Runtime can distinguish `local-runtime`, `browser-direct`, and `http-api` transports and skip unsupported paths with explicit reasons.
3. Batch translation uses scheduling/cache instead of issuing one provider call per DOM text node.
   **Plans**: 2 plans

Plans:

- [x] 07-01: Build the `anylang` adapter base, fetcher bridge, and transport-policy contract.
- [x] 07-02: Add an initial curated provider set with scheduler-backed batching and cache-aware execution.

### Phase 8: DOM Translation Engine Integration

**Goal**: Replace the manual text-mutation-first fallback path with a persistent DOM translation engine.
**Depends on**: Phase 7
**Requirements**: [DOM-01, DOM-02, DOM-03]
**UI hint**: no
**Success Criteria** (what must be TRUE):

1. Fallback translation can translate and restore page content through a dedicated DOM engine while preserving ignored selectors and extension-owned UI.
2. Dynamic DOM updates and lazy translation are supported without recursive translation loops or stale node ownership.
3. Switching between original, native-switched, and translated states leaves the page in a consistent state.
   **Plans**: 2 plans

Plans:

- [x] 08-01: Introduce a `domtranslator`-backed engine behind the current page-translation boundary.
- [x] 08-02: Replace the manual mutation/restore flow with persistent translation, filter configuration, and session-safe state management.

### Phase 9: Provider UX, Security, and Policy

**Goal**: Expose dynamic provider configuration and safe remote-provider behavior to users and diagnostics.
**Depends on**: Phase 8
**Requirements**: [CFG-01, CFG-02]
**UI hint**: yes
**Success Criteria** (what must be TRUE):

1. Settings can manage provider enablement, order, transport, and provider-specific configuration fields without hard-coded UI assumptions.
2. Providers that need secrets or gateways clearly describe setup requirements, privacy implications, and recommended transport.
3. Native-first routing continues to win whenever native switching is available and verified.
   **Plans**: 2 plans

Plans:

- [x] 09-01: Expand settings storage and dashboard UI for dynamic provider configuration and priority management.
- [x] 09-02: Add security/privacy guidance, remote-provider policy, and route guardrails for remote transports.

### Phase 10: Diagnostics and Verification

**Goal**: Make provider expansion and persistent DOM translation observable, explainable, and release-ready.
**Depends on**: Phase 9
**Requirements**: [OBS-01, OBS-02]
**UI hint**: yes
**Success Criteria** (what must be TRUE):

1. Debug/runtime summaries show provider, transport, batching/cache behavior, and skip/fallback reasons for translation events.
2. Verification covers native-first success, provider failure, blocked transport, dynamic DOM translation, and restore-original flows.
3. Release checklist highlights unsupported transport, secret setup, gateway, and downgrade issues before ship.
   **Plans**: 2 plans

Plans:

- [x] 10-01: Extend summaries, traces, metrics, and debug surfaces for dynamic providers and transports.
- [x] 10-02: Add milestone verification scenarios and fallback hardening for provider and DOM translation failures.

### Phase 11: Phase 7 Verification Backfill

**Goal**: Close the verification-chain gap for curated `anylang` integration so Phase 7 requirements are satisfied through standard milestone audit artifacts.
**Depends on**: Phase 10 and the `v1.1` milestone audit
**Requirements**: [TRN-01, TRN-02, TRN-03]
**Gap Closure**: Closes the missing Phase 7 verification artifact and integration gap from the milestone audit.
**UI hint**: no
**Success Criteria** (what must be TRUE):

1. Phase 7 has a standard `07-VERIFICATION.md` covering curated providers, transport-aware routing, batching, and provider-variant cache isolation.
2. Phase 7 validation evidence is no longer draft-only, and the milestone audit can resolve `TRN-01`, `TRN-02`, and `TRN-03` through standard verification sources.
3. Milestone audit no longer flags Phase 7 as a verification-chain gap.
   **Plans**: not planned yet

### Phase 12: Real-Page DOM Flow Closeout

**Goal**: Close the remaining real-page verification flows for persistent DOM translation and restore behavior before milestone archive.
**Depends on**: Phase 10 and the `v1.1` milestone audit
**Requirements**: [OBS-02]
**Gap Closure**: Closes the dynamic DOM updates and restore-original real-page flow gaps from the milestone audit.
**UI hint**: no
**Success Criteria** (what must be TRUE):

1. Dynamic DOM updates on a real page are explicitly verified and recorded in milestone-close verification artifacts.
2. Restore-original flow on a real page is explicitly verified and recorded in milestone-close verification artifacts.
3. Milestone audit no longer lists residual manual verification for these DOM flows.
   **Plans**: not planned yet

## Current Focus

- `v1.1 Provider Expansion` implementation 已完成，Phase 11 已补齐 Phase 7 verification chain。
- 下一步是规划并执行 Phase 12，然后重新运行 milestone audit。

## Progress

**Execution Order:**
Phases execute in numeric order: 6 -> 7 -> 8 -> 9 -> 10 -> 11 -> 12

| Phase                                 | Plans Complete | Status   | Completed  |
| ------------------------------------- | -------------- | -------- | ---------- |
| 6. Provider Runtime Foundation        | 2/2            | Complete | 2026-04-05 |
| 7. AnyLang Adapter Integration        | 2/2            | Complete | 2026-04-05 |
| 8. DOM Translation Engine Integration | 2/2            | Complete | 2026-04-05 |
| 9. Provider UX, Security, and Policy  | 2/2            | Complete | 2026-04-06 |
| 10. Diagnostics and Verification      | 2/2            | Complete | 2026-04-06 |
| 11. Phase 7 Verification Backfill     | 1/1            | Complete | 2026-04-08 |
| 12. Real-Page DOM Flow Closeout       | 0/0            | Planned  | -          |

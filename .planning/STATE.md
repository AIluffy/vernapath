---
gsd_state_version: 1.0
milestone: v1.2
milestone_name: AI SDK LLM Unification
status: executing
stopped_at: Phase 14 planned; execution pending
last_updated: "2026-04-11T06:49:14Z"
last_activity: 2026-04-11 -- Planned Phase 14 with research, validation, and two execution plans
progress:
  total_phases: 5
  completed_phases: 1
  total_plans: 10
  completed_plans: 2
  percent: 20
---

# Project State

## Project Reference

See: .planning/PROJECT.md (updated 2026-04-10)

**Core value:** 在不破坏 `Native First` 的前提下，把翻译 fallback 做成可插拔、可解释、可扩展的能力层，让页面语言切换在不同站点和不同 provider 条件下都能稳定工作。
**Current focus:** Phase 14 execution readiness — Local and Browser Provider Migration

## Current Position

Milestone: v1.2 AI SDK LLM Unification
Phase: 14 (local-and-browser-provider-migration) — PLANNED
Plan: 0 of 2 executed
Status: Phase 14 plans, research, and validation are ready; execution is next
Last activity: 2026-04-11 -- Planned Phase 14 with research, validation, and two execution plans

Progress: [██░░░░░░░░] 20%

## Performance Metrics

**Velocity:**

- Total plans completed: 13
- Average duration: 10 min
- Total execution time: 1.9 hours

**By Phase:**

| Phase | Plans | Total  | Avg/Plan |
| ----- | ----- | ------ | -------- |
| 01    | 2     | 21 min | 11 min   |
| 02    | 2     | 16 min | 8 min    |
| 03    | 2     | 16 min | 8 min    |
| 04    | 2     | 21 min | 11 min   |
| 05    | 2     | 19 min | 10 min   |

**Recent Trend:**

- Last 5 plans: Phase 13 Plan 02 (28 min), Phase 13 Plan 01 (18 min), Phase 07 Plan 02 (14 min), Phase 07 Plan 01 (11 min), Phase 05 Plan 02 (8 min)
- Trend: Stable with longer contract-migration verification loops

_Updated after each plan completion_
| Phase 01 P01 | 7 | 2 tasks | 8 files |
| Phase 01 P02 | 14 | 2 tasks | 5 files |
| Phase 02 P01 | 9 | 2 tasks | 7 files |
| Phase 02 P02 | 7 | 2 tasks | 6 files |
| Phase 03 P01 | 8 | 2 tasks | 5 files |
| Phase 03 P02 | 8 | 2 tasks | 4 files |
| Phase 04 P01 | 12 | 2 tasks | 4 files |
| Phase 04 P02 | 9 | 2 tasks | 5 files |
| Phase 05 P01 | 11 | 2 tasks | 4 files |
| Phase 05 P02 | 8 | 2 tasks | 3 files |
| Phase 07 P01 | 11m | 2 tasks | 11 files |
| Phase 07 P02 | 14m | 2 tasks | 12 files |
| Phase 08 P02 | 18m | 2 tasks | 9 files |

## Accumulated Context

### Decisions

Decisions are logged in PROJECT.md Key Decisions table.
Recent decisions affecting current work:

- [v1.0] Keep WebLLM scoped to enhancement tasks; do not add chat mode.
- [v1.0] Reuse offscreen hosting first, then evaluate service worker persistence later.
- [v1.1] Expand fallback runtime through pluggable providers and transport modes without weakening `Native First`.
- [v1.1/07-01] Register `anylang` translators through a project-owned adapter/fetcher layer instead of package-specific wrappers.
- [v1.1/07-01] Keep remote-capable adapters registered but disabled by default until transport and setup policy allow execution.
- [v1.1/07-02] Use a gateway-style ChatGPT adapter built on `anylang` LLM primitives instead of adding raw API-key handling to the extension.
- [v1.1/07-02] Treat batch capability as a provider concern and make translation cache identity variant-aware by transport, endpoint, and model.
- [v1.1/08-02] Make fallback DOM translation a page-owned persistent session with explicit `observe` / `restore` lifecycle instead of a one-shot mutation pass.
- [v1.1/08-02] Restore active fallback DOM sessions before native switch success or fallback replacement so translated ownership never becomes stale.
- [v1.1/09-context] Split provider UX so `Providers` owns setup and transport, while `Translation & Fallback` owns ordering and route strategy.
- [v1.1/09-context] Keep remote providers opt-in with explicit privacy and gateway guidance, and preserve local-first ordering unless the user explicitly overrides it.
- [v1.1/09] Store provider configuration in a registry-driven `providerSettings` map and keep legacy local-provider fields synchronized for compatibility.
- [v1.1/09] Render provider cards from summary metadata so setup requirements, recommended transport, and privacy notes are visible before remote providers are enabled.
- [v1.1/09] Preserve explicit remote reordering over legacy local-bias flags so remote providers outrank local providers only when the user explicitly enables and reorders them.
- [v1.1/10-context] Extend the existing runtime summary and page debug panel instead of introducing a separate diagnostics surface.
- [v1.1/10-context] Center observability on the latest page-level route and translation trace, including provider, transport, cache or batch, and DOM restore/session outcomes.
- [v1.1/10-context] Combine milestone-closing manual verification scenarios with targeted automated tests on stable runtime contracts.
- [v1.1/10-context] Keep release readiness human-readable while making it provider-aware and severity-shaped through blocking and warning distinctions.
- [v1.1/10-01] Persist a bounded `latestRouteTrace` per tab session and surface it through runtime summaries, page debug payloads, and page diagnostics UI.
- [v1.1/10-01] Reuse the same route-trace model for native success, fallback execution, and restore transitions so provider behavior stays explainable end-to-end.
- [v1.1/10-02] Build release-readiness diagnostics from live provider summaries and route traces, with explicit blocking versus warning semantics.
- [v1.1/10-02] Add a focused `vp run extension#test` seam for diagnostics/runtime contract coverage rather than relying only on conversational UAT.

### Pending Todos

- Execute Phase 14 Plan 01 to migrate Ollama and WebLLM provider internals onto AI SDK-backed adapters behind the completed dispatcher contract.
- Defer the `anylang` bridge rewrite to Phase 16 after the contract and provider migrations are stable.

### Blockers/Concerns

- Remote providers still carry CORS, privacy, and gateway-boundary risks; future milestones should keep explicit real-page verification in scope.
- No known implementation gaps remain in `v1.1`; the milestone is archived and only future-scope decisions remain.

## Session Continuity

Last session: 2026-04-11T06:49:14Z
Stopped at:
Phase 14 planned; execute-phase is next

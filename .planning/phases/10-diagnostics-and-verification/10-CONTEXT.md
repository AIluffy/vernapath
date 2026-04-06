# Phase 10: Diagnostics and Verification - Context

**Gathered:** 2026-04-06
**Status:** Ready for planning

<domain>
## Phase Boundary

Make provider expansion and persistent DOM translation observable, explainable, and release-ready. This phase extends existing diagnostics and summary surfaces so routing, transport, batching, cache behavior, and DOM restore/session outcomes are visible enough to debug and verify. It also closes the milestone with targeted verification coverage and a provider-aware release-readiness checklist. It does not add new providers, build a separate diagnostics product, or turn release readiness into a fully automated ship gate.

</domain>

<decisions>
## Implementation Decisions

### Diagnostics Surface Strategy

- **D-01:** Phase 10 should extend the existing `runtime summary` and page debug panel surfaces instead of introducing a brand-new diagnostics UI.
- **D-02:** Diagnostics should remain centered on the current extension debug surfaces that already aggregate settings, runtime, provider, and page-session state.
- **D-03:** The goal is explainability and operability, not a third parallel status system.

### Trace Granularity

- **D-04:** Each page should expose the latest route and translation trace rather than an unbounded historical event log.
- **D-05:** The trace should at minimum explain candidate providers, skip reasons, the selected provider, selected transport, batch or cache hints, and DOM translation session or restore state when applicable.
- **D-06:** Phase 10 does not attempt full timeline replay, long-lived analytics retention, or an always-growing global trace stream.

### Verification Shape

- **D-07:** Phase 10 should deliver both human verification coverage and targeted automated tests.
- **D-08:** Human verification should absorb the remaining milestone-critical scenarios around provider ordering, blocked transports, fallback replacement, dynamic DOM translation, and restore-original flows.
- **D-09:** Automated coverage should focus on stable seams such as routing, provider status, summary shaping, and restore/session contracts rather than brittle live-network end-to-end checks.
- **D-10:** Remote provider success must not depend on flaky real provider integration during automated verification.

### Release Readiness Posture

- **D-11:** Keep the release checklist human-readable and actionable rather than turning it into a hard automatic ship gate in this phase.
- **D-12:** Expand the checklist to become provider-aware and transport-aware, covering secret/setup requirements, gateway/base URL configuration, transport blocking, downgrade reasons, and restore or verification readiness.
- **D-13:** Distinguish blocking items from warning-only items so shipping decisions are easier to reason about.

### the agent's Discretion

- Exact formatting of trace entries, badges, or summary groupings, as long as the latest provider decision and DOM-session state become easy to read.
- Exact split between runtime summary, page-level diagnostics, and release checklist details, as long as the existing surfaces remain the primary source of truth.
- Exact automated test placement and fixture shape, as long as tests target stable contracts instead of remote live-network behavior.

</decisions>

<specifics>
## Specific Ideas

- Promote router and pipeline attempt data into a concise "latest translation decision" trace instead of keeping it as mostly internal execution detail.
- Make it obvious when a provider was skipped because it was disabled, transport-blocked, missing setup, policy-blocked, or outranked by a higher-priority local provider.
- Show when a fallback translation reused cache, used batch execution, created or restored a DOM session, or yielded control back to native switching.
- Turn release-readiness from a WebLLM-era static checklist into a provider-expansion checklist that explicitly covers remote-provider setup and restore-original safety.

</specifics>

<canonical_refs>

## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Milestone and phase scope

- `.planning/PROJECT.md` — milestone goal, native-first guardrail, and provider-expansion rationale.
- `.planning/REQUIREMENTS.md` — `OBS-01` and `OBS-02` define the acceptance boundary for Phase 10.
- `.planning/ROADMAP.md` — Phase 10 goal, success criteria, and planned plan breakdown.
- `.planning/phases/06-provider-runtime-foundation/06-CONTEXT.md` — locked runtime, transport, and skip-reason abstractions that diagnostics must surface truthfully.
- `.planning/phases/07-anylang-adapter-integration/07-CONTEXT.md` — locked provider-priority, transport, and scheduler decisions that observability must explain.
- `.planning/phases/08-dom-translation-engine-integration/08-CONTEXT.md` — locked DOM session, restore, and dynamic observation semantics that diagnostics and verification must validate.
- `.planning/phases/09-provider-ux-security-and-policy/09-CONTEXT.md` — locked provider UX, setup, and policy decisions that release-readiness surfaces must reflect.
- `apps/extension/AGENTS.md` — extension architecture and verification constraints.

### Existing diagnostics, runtime, and release surfaces

- `apps/extension/src/lib/shared/runtime-summary.ts` — existing runtime-facing summary model that should grow richer rather than be replaced.
- `apps/extension/src/lib/shared/page-debug-panel.ts` — existing page diagnostics surface that can host the new route and DOM-session traces.
- `apps/extension/src/lib/shared/metrics.ts` — current metrics and recent selection structures that can be extended with richer provider and transport context.
- `apps/extension/src/lib/shared/release-checklist.ts` — current release readiness surface that Phase 10 should modernize for provider expansion.
- `apps/extension/src/lib/runtime/session-state.ts` — current session-level state, including selected provider and fallback translation state.

### Routing, pipeline, and verification touchpoints

- `apps/extension/src/lib/translation/router.ts` — route selection and skip-reason generation.
- `apps/extension/src/lib/translation/pipeline.ts` — translation execution, batch behavior, cache use, and fallback application flow.
- `apps/extension/src/lib/translation/provider-status.ts` — provider readiness and route eligibility shaping.
- `apps/extension/src/lib/messaging/background-handlers.ts` — background-side orchestration and translation restore coordination.
- `.planning/phases/07-anylang-adapter-integration/07-UAT.md` — still-open milestone verification scenarios that Phase 10 should help close.

</canonical_refs>

<code_context>

## Existing Code Insights

### Reusable Assets

- `apps/extension/src/lib/shared/runtime-summary.ts`: already centralizes provider order, recent logs, metrics, verification highlights, and release checklist data for dashboard surfaces.
- `apps/extension/src/lib/shared/page-debug-panel.ts`: already packages page settings, capability signals, provider data, session state, and recent logs into a single diagnostics payload.
- `apps/extension/src/lib/shared/metrics.ts`: already tracks provider selections and timing/counter metrics, so it is the natural place to enrich route-attempt observability.
- `apps/extension/src/lib/shared/release-checklist.ts`: already provides a structured checklist model, making it straightforward to expand to provider-aware blocking and warning items.

### Established Patterns

- The extension prefers summary builders over directly exposing low-level execution objects to the UI.
- Session and provider state are already modeled explicitly, so Phase 10 can promote that data into diagnostics without inventing a second ownership path.
- Verification artifacts already live under `.planning/phases/...`, so milestone-close verification should align with the existing GSD phase verification flow.

### Integration Points

- Add richer route-attempt and execution metadata where router, provider status, and pipeline already compute eligibility and selection decisions.
- Expose the latest page-level route trace and DOM-session summary through the current debug payload and runtime summary builders.
- Modernize the release checklist to account for remote-provider safety/setup and DOM restore coverage.
- Add focused tests around summary shaping, route reasoning, and restore/session transitions, then align manual verification prompts with the remaining milestone risks.

</code_context>

<deferred>
## Deferred Ideas

- A standalone analytics or telemetry product is out of scope for Phase 10.
- Full historical trace retention, timeline replay, or cross-page analytics dashboards are deferred.
- Fully automated release gating is out of scope; this phase improves readiness signals without blocking ship purely by automation.
- Additional provider integrations remain outside Phase 10.

</deferred>

---

_Phase: 10-diagnostics-and-verification_
_Context gathered: 2026-04-06_

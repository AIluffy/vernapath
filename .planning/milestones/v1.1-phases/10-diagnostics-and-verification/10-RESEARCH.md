# Phase 10: Diagnostics and Verification - Research

**Researched:** 2026-04-06
**Domain:** making provider expansion and persistent DOM translation observable, explainable, and release-ready without building a separate diagnostics product
**Confidence:** HIGH

<user_constraints>

## User Constraints (from CONTEXT.md)

### Locked Decisions

- Phase 10 should extend the existing `runtime summary` and page debug panel surfaces instead of introducing a brand-new diagnostics UI.
- Diagnostics should remain centered on the current extension debug surfaces that already aggregate settings, runtime, provider, and page-session state.
- The goal is explainability and operability, not a third parallel status system.
- Each page should expose the latest route and translation trace rather than an unbounded historical event log.
- The trace should at minimum explain candidate providers, skip reasons, the selected provider, selected transport, batch or cache hints, and DOM translation session or restore state when applicable.
- Phase 10 does not attempt full timeline replay, long-lived analytics retention, or an always-growing global trace stream.
- Phase 10 should deliver both human verification coverage and targeted automated tests.
- Human verification should absorb the remaining milestone-critical scenarios around provider ordering, blocked transports, fallback replacement, dynamic DOM translation, and restore-original flows.
- Automated coverage should focus on stable seams such as routing, provider status, summary shaping, and restore/session contracts rather than brittle live-network end-to-end checks.
- Remote provider success must not depend on flaky real provider integration during automated verification.
- Keep the release checklist human-readable and actionable rather than turning it into a hard automatic ship gate in this phase.
- Expand the checklist to become provider-aware and transport-aware, covering secret/setup requirements, gateway/base URL configuration, transport blocking, downgrade reasons, and restore or verification readiness.
- Distinguish blocking items from warning-only items so shipping decisions are easier to reason about.

### the agent's Discretion

- Exact formatting of trace entries, badges, or summary groupings, as long as the latest provider decision and DOM-session state become easy to read.
- Exact split between runtime summary, page-level diagnostics, and release checklist details, as long as the existing surfaces remain the primary source of truth.
- Exact automated test placement and fixture shape, as long as tests target stable contracts instead of remote live-network behavior.

### Deferred Ideas (OUT OF SCOPE)

- A standalone analytics or telemetry product is out of scope for Phase 10.
- Full historical trace retention, timeline replay, or cross-page analytics dashboards are deferred.
- Fully automated release gating is out of scope; this phase improves readiness signals without blocking ship purely by automation.
- Additional provider integrations remain outside Phase 10.

</user_constraints>

<research_summary>

## Summary

Phase 10 should be treated as a diagnostics-surface enrichment phase plus a release-closing verification phase. The extension already has the right aggregation seams:

- `runtime-summary.ts` already exposes providers, metrics, logs, verification highlights, and release checklist data.
- `page-debug-panel.ts` already packages page capability, session state, provider status, and cache summaries into one debug payload.
- `router.ts` and `pipeline.ts` already compute route attempts and provider decisions internally.

The gap is not missing plumbing so much as missing promotion of that plumbing into bounded, explainable trace state. Right now the user can often see **what** happened, but not reliably **why this provider/transport won**, **why others were skipped**, or **whether the DOM session restored cleanly**.

The cleanest Phase 10 split is:

- **Plan 10-01:** introduce a bounded latest-route trace model, populate it from routing and translation execution, and surface it through the existing runtime summary and page debug panel.
- **Plan 10-02:** modernize the release checklist so it reflects provider expansion and DOM restore safety, then add the first focused automated tests around the new trace/checklist shaping and existing stable runtime contracts.

Two findings push the phase in this direction:

- `metrics.ts` and `session-state.ts` are still too coarse. They remember provider id and a single reason string, but not the sequence of candidates, transport decisions, downgrade paths, batch/cache usage, or restore outcomes.
- The extension currently has almost no dedicated test files, so `OBS-02` cannot be satisfied by “just add one more manual checklist.” The phase needs a small, pure-module test seam using `vite-plus/test`, while keeping live-provider success out of automated scope.

**Primary recommendation:** make observability a bounded, page-scoped decision trace backed by session state plus summary helpers, then close the milestone with provider-aware release diagnostics and pure-contract tests rather than network-heavy E2E coverage.

</research_summary>

<standard_stack>

## Standard Stack

### Core

| Library / Module                                     | Version / State | Purpose                             | Why Standard                                                                          |
| ---------------------------------------------------- | --------------- | ----------------------------------- | ------------------------------------------------------------------------------------- |
| `apps/extension/src/lib/shared/runtime-summary.ts`   | repo current    | Dashboard/runtime aggregation       | Existing source of truth for provider, metric, and release-readiness surfaces         |
| `apps/extension/src/lib/shared/page-debug-panel.ts`  | repo current    | Page-level diagnostics payload      | Natural place to expose the latest page route trace and DOM translation session state |
| `apps/extension/src/lib/runtime/session-state.ts`    | repo current    | Per-tab runtime/session persistence | Best place to store the latest bounded route trace and restore state                  |
| `apps/extension/src/lib/translation/router.ts`       | repo current    | Route selection and skip reasoning  | Already computes candidate providers and explicit skip reasons                        |
| `apps/extension/src/lib/translation/pipeline.ts`     | repo current    | Translation execution orchestration | Knows batch/cache/fallback execution outcomes that need to become observable          |
| `apps/extension/src/lib/shared/release-checklist.ts` | repo current    | Release-readiness model             | Existing checklist surface should be evolved, not replaced                            |

### Supporting

| Module                                                    | Purpose                                   | When to Use                                                                          |
| --------------------------------------------------------- | ----------------------------------------- | ------------------------------------------------------------------------------------ |
| `apps/extension/src/lib/shared/metrics.ts`                | Recent runtime event and counter storage  | Extend beyond single provider-selection events into bounded trace-aware summaries    |
| `apps/extension/src/lib/messaging/protocol.ts`            | Shared debug/runtime payload types        | Update if the page debug panel or runtime summary payloads grow new trace structures |
| `apps/extension/src/lib/messaging/background-handlers.ts` | Background orchestration and restore flow | Capture restore and fallback replacement outcomes that should appear in traces       |
| `apps/extension/package.json`                             | Extension task entrypoints                | Add a focused `test` script for the first stable automated coverage                  |
| `vite.config.ts`                                          | Project-wide Vite+ config                 | Existing Vite+ entrypoint if targeted tests need lightweight shared configuration    |

</standard_stack>

<codebase_findings>

## Current Code Findings

### Runtime summary already has the right shape, but the data is too coarse

`apps/extension/src/lib/shared/runtime-summary.ts` already exposes:

- `metrics`
- `recentLogs`
- `lastProviderSelection`
- `releaseChecklist`
- `verificationHighlights`
- `activeTabSession`

This means Phase 10 does not need a new diagnostics surface. The missing piece is richer trace content. Today the summary can say a provider was selected, but it cannot explain the ordered candidate list, selected transport, cache/batch participation, or DOM restore transition in a first-class way.

### Page debug panel is the natural page-scoped trace host

`apps/extension/src/lib/shared/page-debug-panel.ts` already combines:

- page identity
- capability snapshot
- session snapshot
- provider summaries
- scoped cache counts
- recent logs
- last provider selection

That makes it the correct place to show the latest page-level route trace. It already avoids inventing a second diagnostics pipeline.

### Metrics and session state are too shallow for explainable fallback behavior

`apps/extension/src/lib/shared/metrics.ts` stores only:

- counter maps
- duration summaries
- recent provider selections of `{ providerId, reason, createdAt }`

`apps/extension/src/lib/runtime/session-state.ts` stores:

- `activeProvider`
- `providerSelectionReason`
- `fallbackTranslationState`
- `lastError`

Neither structure can tell the user which providers were considered, which were skipped, what transport was chosen, whether cache or batch execution was used, or whether a restore transition succeeded.

### Release checklist is stale and still WebLLM-heavy

`apps/extension/src/lib/shared/release-checklist.ts` is still dominated by old WebLLM upgrade concerns. It does not yet capture:

- remote-provider setup requirements
- transport blocking and downgrade posture
- gateway/base URL readiness
- restore-original coverage
- dynamic DOM translation verification

Phase 10 should modernize the checklist so it reflects the current milestone rather than only legacy runtime concerns.

### Phase-closing verification is still partially open

`.planning/phases/07-anylang-adapter-integration/07-UAT.md` still has four pending checkpoints, including:

- local-first provider ordering
- ChatGPT gateway posture
- scheduler-backed batch translation
- provider-variant cache isolation

This is evidence that Phase 10 verification should help close milestone-crossing scenarios instead of inventing only new checks.

### The extension has almost no dedicated tests today

There are effectively no existing extension unit or integration test files, and `apps/extension/package.json` does not yet define a `test` script. To satisfy `OBS-02`, Phase 10 should create a minimal first test seam around pure helper logic and summary shaping rather than depending only on manual UAT.

</codebase_findings>

<architecture_patterns>

## Recommended Patterns

### Pattern 1: Promote route decisions into a bounded `latestRouteTrace`

Store one structured latest trace per tab session, including:

- ordered candidate attempts
- skip reasons
- selected provider
- selected transport
- cache or batch hints
- fallback or downgrade markers
- DOM translation session state
- restore start/finish outcomes

Why this fits: it makes diagnostics explainable without creating an unbounded event store.

### Pattern 2: Shape diagnostics through summary helpers, not raw execution objects

Keep router/pipeline/runtime internals free to evolve, but expose a stable summary model built from trace snapshots for the dashboard and page debug panel.

Why this fits: UI surfaces remain readable and testable, while execution code keeps its internal flexibility.

### Pattern 3: Treat release readiness as a provider-aware checklist with severity

Add explicit blocking or warning semantics to checklist items and cover:

- missing gateway/base URL
- unsafe or unsupported transport
- disabled or setup-required remote providers
- local-first/native-first posture
- restore-original and dynamic DOM verification coverage

Why this fits: operators can see what blocks ship versus what is merely a known warning.

### Pattern 4: Add first tests around pure seams, not live providers

Extract or target pure helpers for:

- route-trace shaping
- release-checklist generation
- session/trace normalization
- verification-highlight derivation

Use `vite-plus/test` and a focused `vp run extension#test` entrypoint.

Why this fits: it gives real automated confidence without depending on external networks or fragile browser automation.

### Anti-Patterns to Avoid

- Dumping raw logger events directly into the UI as the main explanation model.
- Storing an ever-growing per-tab history instead of a bounded latest trace.
- Using live remote provider calls as the primary automated verification path.
- Leaving the release checklist as a static WebLLM-era list while claiming provider expansion is release-ready.

</architecture_patterns>

<dont_hand_roll>

## Don't Hand-Roll

| Problem                         | Don't Build                              | Use Instead                                                      | Why                                                   |
| ------------------------------- | ---------------------------------------- | ---------------------------------------------------------------- | ----------------------------------------------------- |
| Provider-route diagnostics      | A second standalone diagnostics page     | Existing runtime summary plus page debug panel                   | Avoids duplicating state and user confusion           |
| Fallback explanation model      | Raw log dumping or giant event retention | A bounded structured `latestRouteTrace`                          | More readable, stable, and testable                   |
| Release readiness               | Static checklist text with no severity   | Provider-aware blocking/warning checklist items                  | Makes ship decisions clearer                          |
| Automated provider verification | Live remote E2E checks                   | Pure helper tests and contract tests around trace/checklist data | Stable in CI and independent of gateways/CORS/network |
| Test bootstrapping              | Ad hoc scripts outside Vite+             | `vp test` via an extension `test` script and `vite-plus/test`    | Stays aligned with repo tooling rules                 |

</dont_hand_roll>

<common_pitfalls>

## Common Pitfalls

### Pitfall 1: Adding trace fields only to the UI layer

If `runtime-summary.ts` or `page-debug-panel.ts` invents inferred trace copy without session/runtime truth, diagnostics will drift from the actual provider route.

### Pitfall 2: Capturing selected provider but not skipped candidates

This reproduces the current weakness. The user needs to see why a provider was skipped due to transport, setup, policy, or ordering, not only who eventually won.

### Pitfall 3: Ignoring DOM restore transitions

Phase 8 introduced persistent DOM translation sessions. If Phase 10 omits `restoring` and restore completion/failure signals, diagnostics will still miss one of the milestone's main risks.

### Pitfall 4: Overcommitting automated tests to browser/runtime behavior

Trying to fully automate live remote-provider, offscreen-host, and dynamic DOM behavior in one phase will likely create flaky tests. Stable contract tests should come first.

### Pitfall 5: Keeping old checklist language

If release readiness still talks mostly about WebLLM host rebuilds and not about remote provider setup, blocked transports, or restore-original coverage, the milestone will not actually be release-ready.

</common_pitfalls>

## Validation Architecture

Phase 10 should use a three-layer validation setup:

- Quick verification: `vp run extension#check`
- Focused contract tests: `vp run extension#test`
- Wave close verification: `vp run extension#build`

Manual verification is still required for:

- inspecting the latest page-level route trace in the debug panel
- confirming blocked transport and gateway/setup-required messaging
- observing dynamic DOM translation and restore-original flows on a real page
- closing the remaining milestone UAT scenarios carried over from Phase 7 and Phase 8

The automated layer should avoid live remote providers and instead test pure trace/checklist shaping plus stable runtime helpers.

---

_Research completed: 2026-04-06_

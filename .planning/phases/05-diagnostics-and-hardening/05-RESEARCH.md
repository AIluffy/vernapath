# Phase 5: Diagnostics and Hardening - Research

**Researched:** 2026-03-29
**Domain:** WebLLM diagnostics visibility, summary hardening, and final verification coverage in the existing extension dashboard/runtime surfaces
**Confidence:** HIGH

<user_constraints>

## User Constraints

No dedicated `05-CONTEXT.md` exists yet, so this research uses locked constraints carried forward from roadmap, requirements, completed Phase 1-4 work, and extension guardrails.

### Locked Decisions

- Keep `Native First` intact and avoid turning diagnostics into a new product surface.
- Preserve the existing runtime-summary/provider-summary architecture; Phase 5 should expand and harden it rather than replacing it.
- WebLLM remains an enhancement layer, so diagnostics must explain readiness, downgrade, host, and hardware limits without suggesting it replaces deterministic flows.
- Prefer truthful, action-oriented summary text over optimistic or placeholder-ready wording.
- Verification must cover supported, unsupported, degraded, and fallback scenarios, not only the happy path.

### the agent's Discretion

- Exact shape of new runtime/provider summary fields and which ones are persisted versus computed on demand.
- How much route-trace and hardware detail belongs in provider cards versus the broader runtime summary.
- Whether verification artifacts live mostly in release checklist additions, UAT wording, or plan-level validation guidance, as long as final coverage is explicit.

### Deferred Ideas (OUT OF SCOPE)

- Building a new chat-style diagnostics assistant or troubleshooting wizard
- Shipping a new UI shell or redesigning the dashboard information architecture
- New model-selection strategy or service-worker persistence changes

</user_constraints>

<research_summary>

## Summary

The repo already has the right foundation for a final hardening phase. `provider-summary.ts` renders provider cards, `runtime-summary.ts` aggregates browser/runtime/cache/session state, `browser/target.ts` exposes coarse platform capabilities, and Phase 4 now contributes a richer route/fallback reason chain. What remains is not a new subsystem but a final pass to make those surfaces more diagnostic, more truthful, and easier to verify end to end.

There are two main gaps:

1. **Visibility gap:** the current provider/runtime summaries expose pieces of WebLLM state, but they do not yet fully unify transport/host, route-policy signals, hardware capability hints, and latest failure/downgrade context into one explainable contract.
2. **Verification gap:** the current release checklist and UAT flow cover many behaviors, but the project still needs a phase-specific hardening pass that explicitly checks supported, unsupported, host-rebuild, degraded, and translation-route downgrade scenarios.

The clean split for Phase 5 is:

- **Plan 05-01:** expand provider/runtime summaries and dashboard-facing contracts so WebLLM state, host, route reason, errors, and hardware constraints are visible and actionable.
- **Plan 05-02:** strengthen release/verification artifacts so final UAT explicitly covers unsupported/degraded/runtime-rebuild and translation downgrade paths.

</research_summary>

<standard_stack>

## Standard Stack

### Core

| Library / Module                              | Version / State | Purpose                                  | Why Standard                                                                     |
| --------------------------------------------- | --------------- | ---------------------------------------- | -------------------------------------------------------------------------------- |
| Existing `runtime-summary.ts` aggregate       | repo current    | Unified state for dashboard and controls | Already centralizes settings, provider status, caches, logs, and WebLLM runtime. |
| Existing `provider-summary.ts` provider cards | repo current    | Explainable provider-level diagnostics   | Already owns provider detail/action labels and can absorb route/host additions.  |
| Existing browser capability helpers           | repo current    | Platform/hardware explanation            | `browser/target.ts` already exposes browser/offscreen/WebGPU capability flags.   |
| Phase 4 route traces and session state        | repo current    | Translation fallback explainability      | Diagnostics can now surface real downgrade and selection reasons.                |

### Supporting

| Module                                               | Purpose                                 | When to Use                                                                        |
| ---------------------------------------------------- | --------------------------------------- | ---------------------------------------------------------------------------------- |
| `apps/extension/src/lib/shared/runtime-summary.ts`   | Aggregate diagnostics contract          | Add WebLLM route/host/hardware note fields and release-hardening metadata here.    |
| `apps/extension/src/lib/shared/provider-summary.ts`  | Provider-level explanation              | Surface model, route eligibility, last error, and host/runtime hints here.         |
| `apps/extension/src/lib/browser/target.ts`           | Browser/platform capability snapshot    | Extend or refine hardware explanation fields here if needed.                       |
| `apps/extension/src/lib/storage/state.ts`            | Persisted lightweight summary snapshots | Store extra recent-provider/runtime snapshots here only when they add clear value. |
| `apps/extension/src/lib/shared/release-checklist.ts` | Final hardening verification prompts    | Expand checklist to explicitly include degraded WebLLM/runtime scenarios.          |

### Alternatives Considered

| Instead of                      | Could Use                              | Tradeoff                                                      |
| ------------------------------- | -------------------------------------- | ------------------------------------------------------------- |
| Expanding existing summaries    | Build a separate diagnostics subsystem | More flexible, but too large for a final hardening phase.     |
| Action-oriented summary strings | Raw internal state dumps               | Faster, but much less useful to users and future UAT.         |
| Checklist/UAT hardening         | Only rely on `vp check` and `vp build` | Insufficient for mode/runtime/provider degradation scenarios. |

</standard_stack>

<architecture_patterns>

## Architecture Patterns

### Pattern 1: Explainability at Two Levels

Keep diagnostics split across:

- **Provider-level cards** for what each provider can do right now
- **Runtime-level summary** for broader host, browser, cache, and recent-route context

Why this fits: provider cards answer "why not this provider?", while runtime summary answers "what state is the extension in overall?"

### Pattern 2: Derived Notes, Not Placeholder Facts

Diagnostics strings should be derived from existing truthful state such as:

- runtime host and host-checked timestamp
- load source and last error
- current mode and route selection reason
- browser target support flags and WebGPU availability

Why this fits: it avoids inventing certainty where the repo only has hints.

### Pattern 3: Verification Artifacts Track Degraded Paths Explicitly

Final hardening should not add only more UI detail. It should ensure release checklist and UAT criteria explicitly cover:

- unsupported browser/runtime
- host rebuild
- initialization or warmup failure
- translation fast fallback after primary failure
- native-first precedence

Why this fits: by Phase 5, the remaining risk is usually not capability but silent mis-explanation.

### Anti-Patterns to Avoid

- Adding diagnostics fields that duplicate raw state without improving explanation
- Hard-coding optimistic "ready" wording when the route policy or host state is degraded
- Treating final hardening as only documentation instead of also tightening summary contracts

</architecture_patterns>

<dont_hand_roll>

## Don't Hand-Roll

| Problem                     | Don't Build                              | Use Instead                                             | Why                                            |
| --------------------------- | ---------------------------------------- | ------------------------------------------------------- | ---------------------------------------------- |
| WebLLM diagnostics surface  | New custom per-entrypoint state pipeline | Existing `runtime-summary.ts` and `provider-summary.ts` | Keeps all entrypoints aligned.                 |
| Hardware explanation        | Provider-specific ad hoc capability text | Shared browser/runtime capability notes                 | Avoids divergent wording across surfaces.      |
| Final verification coverage | Scattered ad hoc test notes              | Release checklist + phase validation + UAT criteria     | Makes the last phase auditable and repeatable. |

</dont_hand_roll>

<common_pitfalls>

## Common Pitfalls

### Pitfall 1: Diagnostics that lag behind route policy

If provider cards still sound generically "ready" while route policy blocks WebLLM in lite mode or degraded states, the user sees conflicting truth.

### Pitfall 2: Hardware diagnostics that over-promise

`supportsWebGpu()` is only a coarse check. Any GPU/vendor or capability note needs to be framed as explanatory context, not as a guarantee of model quality or stability.

### Pitfall 3: Verification that ignores previously solved regressions

Phase 5 must keep Phase 1-4 behaviors visible: unsupported state, cache/host rebuild, structured detection fallback, and translation route downgrade should all remain in final verification language.

</common_pitfalls>

## Validation Architecture

Phase 5 can keep using the existing extension verification commands:

- Quick verification: `vp run extension#check`
- Wave verification: `vp run extension#build`

Manual verification is still required for:

- unsupported versus supported WebLLM runtime explanation
- host rebuild and degraded runtime explanation
- translation downgrade and native-first precedence visibility in diagnostics
- consistency of runtime/provider summary output across the shared dashboard contract

Sampling strategy:

- Run `vp run extension#check` after every task commit.
- Run `vp run extension#build` after every wave.
- Require conversational UAT that covers supported, unsupported, degraded, and fallback scenarios before closing the phase.

<sources>

## Sources

- WebLLM API Reference: [https://webllm.mlc.ai/docs/user/api_reference.html](https://webllm.mlc.ai/docs/user/api_reference.html)
- WebLLM Advanced Use Cases: [https://webllm.mlc.ai/docs/user/advanced_usage.html](https://webllm.mlc.ai/docs/user/advanced_usage.html)
- Local code:
  - `apps/extension/src/lib/shared/provider-summary.ts`
  - `apps/extension/src/lib/shared/runtime-summary.ts`
  - `apps/extension/src/lib/browser/target.ts`
  - `apps/extension/src/lib/storage/state.ts`
  - `apps/extension/src/lib/shared/release-checklist.ts`

</sources>

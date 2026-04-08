# Phase 10: Diagnostics and Verification - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions captured in CONTEXT.md — this log preserves the discussion.

**Date:** 2026-04-06
**Phase:** 10-diagnostics-and-verification
**Mode:** discuss
**Areas discussed:** diagnostics surface strategy, trace granularity, verification shape, release readiness posture

## Gray Areas Presented

### 1. Diagnostics Surface Strategy

Default proposal:

- Extend the existing `runtime summary` and page debug panel instead of creating a new diagnostics UI
- Keep diagnostics centered on existing extension debug surfaces
- Favor operability over introducing a parallel status system

### 2. Trace Granularity

Default proposal:

- Expose the latest route and translation trace per page
- Include candidate providers, skip reasons, selected provider, transport, cache or batch hints, and DOM session or restore state
- Avoid building an unbounded global event stream or full timeline replay

### 3. Verification Shape

Default proposal:

- Deliver both human verification coverage and targeted automated tests
- Use manual verification to close remaining milestone scenarios such as local-first ordering, blocked transport, dynamic DOM translation, and restore-original flows
- Focus automated tests on stable seams rather than flaky live remote-provider checks

### 4. Release Readiness Posture

Default proposal:

- Keep the checklist human-readable and actionable
- Make it provider-aware and transport-aware
- Distinguish blocking items from warning-only items without turning the checklist into a hard automated ship gate

## User Confirmation

User response: `1`

Interpreted as acceptance of the default proposal set presented in the numbered options.

## Resulting Locked Decisions

- Phase 10 will extend the existing runtime summary and page debug panel rather than creating a new diagnostics product surface.
- Observability will center on the latest page-level route and translation trace, covering provider eligibility, selection, transport, cache or batch behavior, and DOM restore/session state.
- Verification will combine milestone-closing manual scenarios with targeted automated tests around stable runtime contracts.
- Release readiness will remain human-readable but become provider-aware, transport-aware, and severity-shaped through blocking and warning distinctions.

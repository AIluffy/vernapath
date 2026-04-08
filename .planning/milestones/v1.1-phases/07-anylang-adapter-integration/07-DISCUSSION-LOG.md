# Phase 7: AnyLang Adapter Integration - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions captured in CONTEXT.md — this log preserves the discussion.

**Date:** 2026-04-05
**Phase:** 07-anylang-adapter-integration
**Mode:** discuss
**Areas discussed:** curated provider rollout, LLM provider security and transport posture, batching and scheduler boundary, routing and default priority

## Gray Areas Presented

### 1. Curated Provider Rollout

Default proposal:

- Start with one classic translator and one LLM-backed translator
- Use the classic provider to validate public translator adapter shape
- Use a single LLM-backed provider to validate secret-bearing adapter shape without multiplying risk

### 2. LLM Provider Security and Transport Posture

Default proposal:

- Allow LLM-backed `anylang` providers only as advanced or experimental fallback providers in Phase 7
- Mark them as `http-api`-recommended even if browser-direct execution is technically possible
- Keep browser-direct use opt-in and non-default

### 3. Batching and Scheduler Boundary

Default proposal:

- Use scheduler-backed `translateBatch` for `anylang` adapters
- Keep existing provider batch behavior as-is for non-`anylang` providers
- Keep offscreen as the execution bridge, not the owner of provider-specific batching strategy

### 4. Routing and Default Priority

Default proposal:

- Keep new `anylang` providers below existing local-first providers by default
- Preserve `Native First` and local-first fallback behavior
- Require explicit skip reasons for transport and policy blocks

## User Confirmation

User response: `用默认方案`

## Resulting Locked Decisions

- Phase 7 will use a curated rollout with one classic and one LLM-backed `anylang` provider shape.
- Credentialed LLM-backed providers remain advanced or experimental fallback options and do not become the default recommended path.
- Scheduler-backed batch execution is scoped to `anylang` adapters for this phase.
- New `anylang` providers stay below existing local providers by default and must preserve explicit routing explanations.

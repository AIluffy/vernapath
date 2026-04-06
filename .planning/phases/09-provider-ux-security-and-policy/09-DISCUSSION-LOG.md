# Phase 9: Provider UX, Security, and Policy - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions captured in CONTEXT.md — this log preserves the discussion.

**Date:** 2026-04-06
**Phase:** 09-provider-ux-security-and-policy
**Mode:** discuss
**Areas discussed:** settings surface split, dynamic configuration model, remote-provider security posture, ordering and policy guardrails

## Gray Areas Presented

### 1. Settings Surface Split

Default proposal:

- Keep provider-specific configuration in `Providers`
- Keep routing and fallback strategy in `Translation & Fallback`
- Avoid scattering provider controls across unrelated settings sections

### 2. Dynamic Configuration Model

Default proposal:

- Move to registry-driven common fields instead of adding more provider-specific hard-coded settings fields
- Support `enabled`, `transport`, `baseUrl`, and `model` as the common field set for this phase
- Stop short of a fully arbitrary schema-form builder

### 3. Remote Provider Security Posture

Default proposal:

- Keep remote providers disabled by default
- Mark secret-bearing or gateway-backed providers as advanced or experimental
- Make privacy impact and recommended `http-api` transport explicit in the UI

### 4. Ordering and Policy Guardrails

Default proposal:

- Keep native switching outside the sortable fallback list
- Let users reorder enabled fallback providers only
- Preserve local-first defaults unless the user explicitly opts into remote-priority ordering

## User Confirmation

User response: `1`

Interpreted as acceptance of the default proposal set presented in the numbered options.

## Resulting Locked Decisions

- `Providers` owns provider setup, transport, enablement, and risk messaging, while `Translation & Fallback` owns fallback ordering and route strategy.
- Phase 9 will use a registry-driven common provider-settings model with curated extras instead of a fully arbitrary schema-form system.
- Remote providers remain opt-in, with strong privacy and transport guidance, especially for secret-bearing LLM-backed providers.
- Native switching remains outside user-sortable fallback ordering, and local-first stays the default posture until the user explicitly changes it.

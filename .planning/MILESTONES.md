# Milestones

## v1.1 Provider Expansion (Shipped: 2026-04-08)

**Phases completed:** 7 phases, 12 plans, 12 tasks

**Key accomplishments:**

- Shared translation runtime package with transport-aware provider contract, registry, and status/meta helpers
- Extension runtime migrated onto the shared translation provider contract with preserved fallback behavior
- Project-owned `anylang` adapter toolkit with transport-aware routing and safe default enablement for remote translators
- Curated `LibreTranslate` and `ChatGPT` adapters with scheduler-backed offscreen batching and provider-variant cache identity
- Project-owned `domtranslator` wrapper with explicit node filtering and a fallback pipeline that now applies translations through a DOM engine boundary
- Persistent fallback DOM translation sessions with explicit restore flows, runtime state, and dynamic DOM observation
- Registry-driven provider settings, provider-scoped runtime context, and a dynamic settings surface for fallback providers
- Remote-provider guidance, transport-aware routing, and guardrails that keep Native First intact while allowing explicit remote opt-in
- Bounded route traces, trace-aware runtime metrics, and richer page diagnostics for provider/transport decisions
- Provider-aware release readiness, focused diagnostics tests, and milestone-close verification signals
- The final real-page DOM verification gaps are closed with dedicated UAT evidence, a standard verification report, and restored `OBS-02` traceability

---

## v1.0 WebLLM Upgrade (Shipped: 2026-03-29)

**Phases completed:** 5 phases, 10 plans, 20 tasks

**Key accomplishments:**

- Official WebLLM package wiring, a reusable MLCEngine adapter, and a richer persisted runtime snapshot contract for later facade migration
- Adapter-backed WebLLM runtime lifecycle with truthful initialize/warmup/error semantics carried through provider status and dashboard summaries
- Offscreen-owned WebLLM lifecycle and generation dispatch, with the visible runtime reduced to a host-triggering facade
- Host-aware WebLLM runtime snapshots with truthful recovery checks and summary text that distinguishes cold start, cache reuse, and host rebuilds
- Task-oriented structured generation config routed through the offscreen WebLLM host without introducing chat-mode abstractions
- Evidence-first detector prompt/schema normalization with resolver-side guardrails that keep AI inference additive rather than authoritative
- Policy-first WebLLM routing with explicit skip reasons before any translation execution begins
- Shared translation-task execution for WebLLM with preserved primary-failure and fast-fallback traces
- Shared WebLLM diagnostics now explain host, transport, cache reuse, browser constraints, and current-page selection context from the existing dashboard surfaces
- Release and verification surfaces now describe concrete supported, unsupported, degraded, and fallback behaviors using the same shared runtime summary path

---

# Milestones

## v1.2 AI SDK LLM Unification (Shipped: 2026-04-14)

**Phases completed:** 7 phases, 15 plans, 30 tasks

**Key accomplishments:**

- A project-owned translation execution contract now preserves provider metadata while routing AI-backed translation work through one background or offscreen-aware dispatcher
- The unified dispatcher contract now owns managed AI translation execution end-to-end without changing current provider ids, Native First semantics, or route-trace policy truthfulness
- AI SDK-backed Ollama execution plus an offscreen-owned Browser AI WebLLM adapter wired into the existing translation contract
- Dispatcher-backed Ollama and WebLLM runtime call sites with offscreen-owned WebLLM execution and regression coverage for Native First plus wasm fallback continuity
- AI SDK-backed Gateway and LM Studio adapters, disabled-by-default provider settings, and registry metadata wired into the existing managed-provider contract
- Gateway and LM Studio now participate truthfully in fallback routing, provider cards, and release-readiness surfaces without weakening the existing local-first defaults
- ChatGPT anylang translation now delegates execution through the project-owned AI dispatcher while preserving curated adapter metadata and pinned provider context.
- Pinned fallback routing now preserves provider-variant cache identity, route-trace truthfulness, and offscreen batch context across the ChatGPT bridge migration.
- Structured provider readiness diagnostics and provider-first route explanations wired into the existing dashboard and page debug panel
- Truthful release classification, fallback or offscreen verification coverage, and a milestone-close operator checklist for real-page diagnostics closeout
- Phase-local verification backfill for the unified contract and provider-expansion work, with explicit Phase 19 live-UAT boundaries preserved
- Traceability repaired for Phase 13 and Phase 15 by pointing the milestone docs at direct verification reports, while keeping live provider endpoint UAT explicitly assigned to Phase 19.
- Plan-scoped live UAT evidence for Ollama and Browser AI WebLLM with truthful success classifications
- Gateway and LM Studio live fallback translations were executed and recorded as direct Pass evidence for AISDK-03 and AISDK-04.
- Phase 19 live-provider evidence is now closed with direct Pass classifications for Ollama, Browser AI WebLLM, AI Gateway, and LM Studio.

---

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

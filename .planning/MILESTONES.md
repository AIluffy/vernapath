# Milestones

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

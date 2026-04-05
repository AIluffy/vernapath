# Feature Research

**Domain:** Multi-provider translation fallback and persistent DOM translation for a browser extension
**Researched:** 2026-04-05
**Confidence:** HIGH

## Feature Landscape

### Table Stakes (Users Expect These)

| Feature                                  | Why Expected                                                                                      | Complexity | Notes                                                                                       |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------- | ---------- | ------------------------------------------------------------------------------------------- |
| Pluggable provider runtime               | Without this, every new provider requires touching multiple hard-coded unions and UI lists        | HIGH       | Current code hard-codes provider IDs across settings, protocol, router, and summary layers. |
| More translator coverage                 | The user explicitly wants more translation services and more LLM-backed translators               | MEDIUM     | `anylang` gives a path to expand coverage without re-implementing every service.            |
| Persistent page translation              | “无缝切换语言” requires dynamic DOM, restore, and state continuity, not one-shot text replacement | HIGH       | `domtranslator` is directly aimed at this problem.                                          |
| Batch translation scheduling             | DOM translation can generate many small requests quickly                                          | MEDIUM     | `anylang` scheduler is designed for exactly this high-call-rate scenario.                   |
| Provider diagnostics and routing reasons | More providers means more failure modes and more user confusion without explanations              | MEDIUM     | Existing dashboard/debug surfaces can be extended rather than replaced.                     |
| Native-first guardrails                  | More providers must not push the product into “always translate everything” behavior              | MEDIUM     | Existing Native First policy remains the core product boundary.                             |

### Differentiators (Competitive Advantage)

| Feature                                  | Value Proposition                                                                         | Complexity | Notes                                                                                |
| ---------------------------------------- | ----------------------------------------------------------------------------------------- | ---------- | ------------------------------------------------------------------------------------ |
| Curated provider packs                   | A clean way to ship a few high-value providers first instead of exposing a chaotic matrix | MEDIUM     | Good rollout path for free translators, local runtimes, and premium remote services. |
| Transport-aware routing                  | Lets the same page pipeline use local runtime, browser-direct, or HTTP API transports     | HIGH       | This is the cleanest path to later Web API support.                                  |
| Dynamic DOM translation with restore     | Makes fallback mode feel like a real page mode, not a destructive one-shot mutation       | HIGH       | Strong user-visible quality improvement over the current manual pipeline.            |
| Per-provider security and privacy policy | Explains when page text stays local versus when it can leave the device                   | MEDIUM     | Important for trust when remote LLM translators are introduced.                      |

### Anti-Features (Commonly Requested, Often Problematic)

| Feature                                              | Why Requested                                  | Why Problematic                                                              | Alternative                                                           |
| ---------------------------------------------------- | ---------------------------------------------- | ---------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| Turn ChatGPT/Gemini into a chat panel                | LLM presence invites “assistant mode” requests | It changes product scope and verification burden entirely                    | Keep remote LLMs as translator adapters only.                         |
| Add every `anylang` provider immediately             | It sounds like “maximum flexibility”           | It creates large verification, quality, CORS, and support surface area       | Start with a representative set and grow by demand.                   |
| Save remote API keys by default in extension storage | It is the easiest setup path                   | It is the wrong security default for valuable credentials                    | Prefer `http-api` transport or clearly marked advanced BYO-key flows. |
| Replace `Native First` with “always translate” mode  | Feels seamless on paper                        | It breaks the product’s main value and can degrade high-quality native sites | Keep native path primary and translation fallback explicit.           |

## Feature Categories for This Milestone

### Provider Runtime

- Dynamic provider contract and registry
- Capability/status metadata
- Migration of existing providers to the new contract

### Transport and AnyLang Integration

- `anylang` adapter base
- Scheduler/cache-backed batching
- Direct vs local vs HTTP API transport policy

### DOM Translation Engine

- Persistent translation/restore
- Dynamic DOM update handling
- Lazy translation and node filtering

### Provider UX and Security

- Provider enablement/order/config UI
- Remote provider warnings and credential policy

### Observability and Verification

- Provider/transport traces in diagnostics
- Verification of restore/dynamic DOM/failure fallback

## Feature Dependencies

```text
Pluggable provider runtime
└──requires──> shared provider contract
└──requires──> migration of existing providers and settings

AnyLang provider support
└──requires──> transport abstraction
└──requires──> scheduler/cache wiring

Persistent DOM translation
└──requires──> domtranslation engine boundary
└──requires──> session-safe restore semantics

Provider diagnostics
└──requires──> richer provider metadata
└──requires──> transport-aware routing traces
```

## MVP Definition

### Launch With (v1.1)

- [ ] Shared translation provider runtime that no longer hard-codes the provider set
- [ ] `anylang` adapter base with a curated initial provider set
- [ ] `domtranslator` integration behind a project-owned translation engine boundary
- [ ] Transport-aware routing policy with explicit privacy/security behavior
- [ ] Expanded settings and diagnostics for dynamic providers

### Add After Validation (v1.1.x)

- [ ] Additional curated providers after the runtime contract stabilizes
- [ ] More aggressive viewport/lazy translation tuning
- [ ] Better site-level policy and glossary support

### Future Consideration (v2+)

- [ ] Actual `apps/api` or equivalent Web API gateway
- [ ] Cost and quota controls for premium providers
- [ ] Site-specific terminology memory or glossary overlays

## Feature Prioritization Matrix

| Feature                           | User Value | Implementation Cost | Priority |
| --------------------------------- | ---------- | ------------------- | -------- |
| Pluggable provider runtime        | HIGH       | HIGH                | P1       |
| AnyLang adapter layer             | HIGH       | MEDIUM              | P1       |
| Persistent DOM translation        | HIGH       | HIGH                | P1       |
| Provider config and diagnostics   | HIGH       | MEDIUM              | P1       |
| HTTP API-ready transport boundary | HIGH       | MEDIUM              | P1       |
| Broad provider catalog            | MEDIUM     | HIGH                | P2       |
| Hosted Web API service            | MEDIUM     | HIGH                | P3       |

## Sources

- [AnyLang npm package](https://www.npmjs.com/package/anylang)
- [translate-tools/domtranslator](https://github.com/translate-tools/domtranslator)
- Local codebase and codebase map in `.planning/codebase/`

---

_Feature research for: provider expansion and persistent DOM translation_
_Researched: 2026-04-05_

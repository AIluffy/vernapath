# Requirements: Page Language Switcher

**Defined:** 2026-04-10
**Core Value:** 在不破坏 `Native First` 的前提下，把翻译 fallback 做成可插拔、可解释、可扩展的能力层，让页面语言切换在不同站点和不同 provider 条件下都能稳定工作。

## v1.2 Requirements

### AI SDK Providers

- [x] **AISDK-01**: User can enable an AI SDK-backed Ollama provider and run fallback translation against the configured local Ollama endpoint and model.
- [x] **AISDK-02**: User can enable an AI SDK-backed Browser AI WebLLM provider and run fallback translation inside the browser runtime while preserving the existing offscreen execution boundary.
- [x] **AISDK-03**: User can enable an AI Gateway provider and run fallback translation against supported cloud models through configured gateway settings.
- [x] **AISDK-04**: User can enable an LM Studio provider and run fallback translation against a configured local OpenAI-compatible endpoint.

### Unified Translation Contract

- [x] **TRANS-01**: User-triggered fallback translation uses one project-owned translation contract regardless of whether the underlying provider is Ollama, Browser AI WebLLM, AI Gateway, or LM Studio.
- [x] **TRANS-02**: The unified translation contract supports both single-text and batch translation without changing page fallback and restore behavior.
- [x] **TRANS-03**: Provider routing, provider settings, cache identity, and selection traces remain accurate after the AI SDK migration.

### Anylang Integration

- [x] **ANYL-01**: `anylang`-backed translators can call the same unified translation contract instead of maintaining provider-specific LLM request paths.
- [x] **ANYL-02**: `anylang` integrations preserve provider context such as model and endpoint selection when they call the unified translation contract.

### Settings and Diagnostics

- [x] **CONF-01**: User can configure endpoint and model settings for AI Gateway and LM Studio through the existing provider settings model.
- [x] **CONF-02**: User can see readiness, selected provider, and failure reasons for AI SDK-backed providers in the existing dashboard and diagnostics surfaces.
- [x] **CONF-03**: Existing `Native First`, remote opt-in, and transport policy guardrails continue to apply after the migration.

### Compatibility and Verification

- [x] **COMP-01**: Existing non-LLM fallback paths such as `wasm-nmt` continue to work without regression while AI SDK-backed providers are introduced.
- [x] **COMP-02**: Existing translation fallback, restore, and offscreen execution flows continue to pass verification with AI SDK-backed providers enabled.

## Future Requirements

### Observability and Operations

- **OBS-01**: User can inspect provider usage, latency, quota, or cost metrics for premium cloud providers.
- **OBS-02**: User can compare provider behavior across local, browser, gateway, and OpenAI-compatible transports from the diagnostics surfaces.

### Translation Quality Enhancements

- **QUAL-01**: User can configure glossary or translation memory behavior for supported providers.
- **QUAL-02**: User can apply finer-grained site or content translation strategies beyond the current fallback scope.

### Validation Debt

- **VAL-01**: The project resolves remaining Nyquist validation debt from prior milestones or explicitly archives it with rationale.

## Out of Scope

| Feature                                                                                 | Reason                                                                                                                    |
| --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| General chat UI or copilot mode                                                         | This milestone is about LLM provider unification for translation fallback, not turning the extension into a chat product. |
| Replacing `Native First` with direct LLM translation as the primary path                | This would break the product boundary established in previous milestones.                                                 |
| Storing premium cloud API keys in extension local storage as the default recommendation | Security posture remains insufficient for a default user-facing approach.                                                 |
| Broad rollout of every AI SDK or `anylang` provider in one milestone                    | This would expand validation, CORS, and maintenance scope beyond the current migration goal.                              |

## Traceability

| Requirement | Phase    | Status    | Evidence                                                                                                                                                                           |
| ----------- | -------- | --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AISDK-01    | Phase 19 | Complete  | `.planning/phases/19-live-provider-uat-closure/19-VERIFICATION.md` directly records `Pass` for Ollama live fallback UAT and reconciles the plan-scoped evidence.                   |
| AISDK-02    | Phase 19 | Complete  | `.planning/phases/19-live-provider-uat-closure/19-VERIFICATION.md` directly records `Pass` for Browser AI WebLLM live browser-runtime UAT and reconciles the plan-scoped evidence. |
| AISDK-03    | Phase 19 | Complete  | `.planning/phases/19-live-provider-uat-closure/19-VERIFICATION.md` directly records `Pass` for AI Gateway live fallback UAT and reconciles the plan-scoped evidence.               |
| AISDK-04    | Phase 19 | Complete  | `.planning/phases/19-live-provider-uat-closure/19-VERIFICATION.md` directly records `Pass` for LM Studio live fallback UAT and reconciles the plan-scoped evidence.                |
| TRANS-01    | Phase 13 | Complete  | `.planning/phases/13-unified-ai-sdk-contract-foundation/13-VERIFICATION.md` directly verifies the unified translation contract proof                                               |
| TRANS-02    | Phase 13 | Complete  | `.planning/phases/13-unified-ai-sdk-contract-foundation/13-VERIFICATION.md` directly verifies single-text and batch contract continuity                                            |
| TRANS-03    | Phase 16 | Complete  | Phase 16 verification report confirms provider routing, settings, cache identity, and selection traces remain accurate                                                             |
| ANYL-01     | Phase 16 | Complete  | Phase 16 verification report confirms `anylang` translators use the unified translation contract                                                                                   |
| ANYL-02     | Phase 16 | Complete  | Phase 16 verification report confirms `anylang` preserves provider context when calling the contract                                                                               |
| CONF-01     | Phase 15 | Complete  | Phase 15 verification report confirms Gateway and LM Studio settings use the existing provider model                                                                               |
| CONF-02     | Phase 17 | Complete  | Phase 17 verification report confirms the diagnostics surfaces explain readiness and failure reasons                                                                               |
| CONF-03     | Phase 13 | Complete  | `.planning/phases/13-unified-ai-sdk-contract-foundation/13-VERIFICATION.md` directly verifies Native First, remote opt-in, and transport policy guardrails                         |
| COMP-01     | Phase 14 | Completed | Phase 14 verification report confirms non-LLM fallback continuity during AI SDK provider introduction                                                                              |
| COMP-02     | Phase 17 | Complete  | Phase 17 verification report confirms fallback, restore, and offscreen flows remain verified with AI SDK-backed providers                                                          |

**Coverage:**

- v1.2 requirements: 14 total
- Mapped to phases: 14
- Unmapped: 0

---

_Requirements defined: 2026-04-10_
_Last updated: 2026-04-13 after Phase 18 verification backfill reconciliation_

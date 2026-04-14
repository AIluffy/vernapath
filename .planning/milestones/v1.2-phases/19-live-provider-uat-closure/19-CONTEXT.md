# Phase 19: Live Provider UAT Closure - Context

**Gathered:** 2026-04-13
**Status:** Ready for planning

<domain>
## Phase Boundary

This phase records archive-ready live provider verification for Ollama, Browser AI WebLLM, AI Gateway, and LM Studio. It defines how to run, classify, and document the remaining provider-specific live checks so the milestone audit can close the last evidence gaps. It does not redesign provider behavior, reopen the unified contract, or add new runtime features.

</domain>

<decisions>
## Implementation Decisions

### Pass vs expected-blocked policy

- **D-01:** For local providers such as Ollama and LM Studio, the preferred closure outcome is a real successful live translation run; they should not default to documentation-only closure.
- **D-02:** For WebLLM, `Expected blocked` is an acceptable closeout status when browser/runtime support prevents a clean live run and the diagnostics explain that truthfully.
- **D-03:** For Gateway, `Expected blocked` is an acceptable closeout status when remote access is intentionally unavailable, policy-blocked, or setup-blocked and the diagnostics explain that clearly.
- **D-04:** A result is a `Regression` whenever the provider should have been runnable or the diagnostics misreport what actually happened.

### Provider-specific test matrix

- **D-05:** Ollama should be tested through a real successful fallback translation against a reachable local endpoint and selected model whenever that endpoint is available.
- **D-06:** LM Studio should be tested the same way as Ollama: a real successful translation against a reachable local OpenAI-compatible endpoint whenever available.
- **D-07:** Browser AI WebLLM should attempt a real live run first, but may close as `Expected blocked` when browser/runtime support prevents success.
- **D-08:** AI Gateway should attempt a real live run when a configured gateway is available; otherwise `Expected blocked` is acceptable when policy/setup or environment truthfully explains the block.

### Human UAT artifact shape

- **D-09:** Phase 19 should produce one human-UAT artifact per plan rather than one milestone-wide combined provider note.
- **D-10:** Each provider gets its own section with setup state, action taken, observed result, and final classification.
- **D-11:** The UAT artifacts should explicitly record attempted setup conditions, even when the result is `Expected blocked`.
- **D-12:** The UAT artifacts should contain enough milestone-evidence linkage that the audit can cite them directly without reinterpretation.

### Milestone closure standard

- **D-13:** The milestone may archive as passed after Phase 19 only when every remaining provider gap is resolved to either explicit `Pass` or explicit allowed `Expected blocked`, with no unexplained partials left.
- **D-14:** An `Expected blocked` provider is acceptable only when the environment/setup reason and diagnostics evidence are explicit and credible.
- **D-15:** Any provider that ends in `Regression` keeps the milestone non-archive-ready and should force a new gap or follow-up phase instead of being silently downgraded.
- **D-16:** After successful Phase 19 completion, the milestone audit should say that all remaining provider evidence is closed, with only clearly documented accepted blocked states if any remain.

### the agent's Discretion

- Exact UAT template wording, headings, and evidence-link formatting as long as the provider-specific sections remain explicit and audit-friendly.
- Exact split of which provider pair lives in `19-01` versus `19-02`, as long as `19-01` covers Ollama/WebLLM and `19-02` covers Gateway/LM Studio.
- Exact wording used in the milestone audit and requirements reconciliation when translating UAT outcomes into final archive-readiness language.

</decisions>

<canonical_refs>

## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Gap source and phase scope

- `.planning/v1.2-MILESTONE-AUDIT.md` — Current milestone audit showing that the only remaining evidence gaps are live provider endpoint proof for `AISDK-01` through `AISDK-04`.
- `.planning/ROADMAP.md` — Phase 19 goal, requirement mapping, and the explicit note that this phase closes live provider UAT evidence.
- `.planning/REQUIREMENTS.md` — Current traceability rows for `AISDK-01`, `AISDK-02`, `AISDK-03`, and `AISDK-04`, all still pending and assigned to Phase 19.
- `.planning/STATE.md` — Current milestone state and accumulated decisions affecting provider behavior and verification posture.
- `.planning/PROJECT.md` — Product boundary, `Native First` requirement, privacy posture, and remote-provider constraints that still govern live UAT classification.

### Existing provider verification and UAT context

- `.planning/phases/14-local-and-browser-provider-migration/14-VERIFICATION.md` — Existing phase verification showing Ollama and Browser AI WebLLM implementation proof plus the unresolved live runtime checks.
- `.planning/phases/15-gateway-and-lm-studio-provider-expansion/15-VERIFICATION.md` — Existing phase verification showing Gateway and LM Studio wiring/settings proof while keeping live provider endpoint UAT deferred.
- `.planning/phases/17-diagnostics-and-verification-closeout/17-HUMAN-UAT.md` — Existing human-UAT artifact shape that can serve as the baseline for provider-specific live UAT records.
- `.planning/phases/17-diagnostics-and-verification-closeout/17-VERIFICATION.md` — Existing final diagnostics/closeout verification that Phase 19 should build on rather than reopen.
- `.planning/phases/18-milestone-verification-backfill/18-VERIFICATION.md` — Explicit statement that all remaining milestone evidence gaps are now confined to live provider endpoint proof.

### Existing code and settings seams the UAT will exercise

- `apps/extension/src/lib/ai/providers/ollama.ts` — Ollama provider runtime path and endpoint/model handling.
- `apps/extension/src/lib/ai/runtime/browser-ai-webllm.ts` — Browser AI WebLLM runtime path and generation helper.
- `apps/extension/src/lib/ai/runtime/webllm-offscreen-host.ts` — Offscreen-owned WebLLM lifecycle and diagnostics capture.
- `apps/extension/src/lib/ai/providers/gateway.ts` — Gateway provider runtime and setup requirements.
- `apps/extension/src/lib/ai/providers/lmstudio.ts` — LM Studio provider runtime and local endpoint behavior.
- `apps/extension/src/lib/shared/provider-summary.ts` — Readiness/detail wording that UAT results will validate against real behavior.
- `apps/extension/src/lib/shared/release-checklist.ts` — Classification semantics for blocked, warning, and blocking states.

</canonical_refs>

<code_context>

## Existing Code Insights

### Reusable Assets

- `17-HUMAN-UAT.md` already provides a concise, real-page verification format that can be adapted into plan-specific provider UAT artifacts.
- Phase 14 and Phase 15 verification reports already separate code-proof from live endpoint proof, which is the exact boundary Phase 19 now has to close.
- Provider summaries and release checklist semantics already encode the `Pass` vs `Expected blocked` vs `Regression` language Phase 19 should validate against live runs.

### Established Patterns

- Local providers are expected to succeed when their local endpoints are available; blocked states are more credible for browser/runtime-limited or remote-policy-limited paths.
- Human-UAT evidence is phase-local and should be directly citable from audits and verification reports.
- Phase-level verification should not overclaim live proof when a provider was merely wired or configured correctly.

### Integration Points

- Phase 19 must connect live UAT results back into the milestone audit and requirement rows for `AISDK-01` through `AISDK-04`.
- The provider-specific UAT artifacts should be consumable by later verification or milestone-completion workflows without manual reinterpretation.
- The final audit update after Phase 19 should be able to collapse the current provider partials to either `Pass`, `Expected blocked`, or a new follow-up gap.

</code_context>

<specifics>
## Specific Ideas

- Local providers should ideally end with concrete successful live translation evidence, not just “not blocked.”
- WebLLM and Gateway should still attempt real runs, but the final artifact must be allowed to say `Expected blocked` when the environment truthfully prevents success.
- Each provider’s UAT section should read like a reproducible operator record: what was configured, what was attempted, what actually happened, and how it was classified.
- After Phase 19, the milestone audit should have no remaining “partial” provider evidence rows.

</specifics>

<deferred>
## Deferred Ideas

None — this phase is the explicit endpoint-UAT closure boundary for the remaining milestone gaps.

</deferred>

---

_Phase: 19-live-provider-uat-closure_
_Context gathered: 2026-04-13_

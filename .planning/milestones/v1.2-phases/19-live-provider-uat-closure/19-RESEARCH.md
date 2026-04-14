<user_constraints>

## User Constraints (from CONTEXT.md)

### Locked Decisions

- D-01: For local providers such as Ollama and LM Studio, the preferred closure outcome is a real successful live translation run; they should not default to documentation-only closure.
- D-02: For WebLLM, `Expected blocked` is an acceptable closeout status when browser/runtime support prevents a clean live run and the diagnostics explain that truthfully.
- D-03: For Gateway, `Expected blocked` is an acceptable closeout status when remote access is intentionally unavailable, policy-blocked, or setup-blocked and the diagnostics explain that clearly.
- D-04: A result is a `Regression` whenever the provider should have been runnable or the diagnostics misreport what actually happened.
- D-05: Ollama should be tested through a real successful fallback translation against a reachable local endpoint and selected model whenever that endpoint is available.
- D-06: LM Studio should be tested the same way as Ollama: a real successful translation against a reachable local OpenAI-compatible endpoint whenever available.
- D-07: Browser AI WebLLM should attempt a real live run first, but may close as `Expected blocked` when browser/runtime support prevents success.
- D-08: AI Gateway should attempt a real live run when a configured gateway is available; otherwise `Expected blocked` is acceptable when policy/setup or environment truthfully explains the block.
- D-09: Phase 19 should produce one human-UAT artifact per plan rather than one milestone-wide combined provider note.
- D-10: Each provider gets its own section with setup state, action taken, observed result, and final classification.
- D-11: The UAT artifacts should explicitly record attempted setup conditions, even when the result is `Expected blocked`.
- D-12: The UAT artifacts should contain enough milestone-evidence linkage that the audit can cite them directly without reinterpretation.
- D-13: The milestone may archive as passed after Phase 19 only when every remaining provider gap is resolved to either explicit `Pass` or explicit allowed `Expected blocked`, with no unexplained partials left.
- D-14: An `Expected blocked` provider is acceptable only when the environment/setup reason and diagnostics evidence are explicit and credible.
- D-15: Any provider that ends in `Regression` keeps the milestone non-archive-ready and should force a new gap or follow-up phase instead of being silently downgraded.
- D-16: After successful Phase 19 completion, the milestone audit should say that all remaining provider evidence is closed, with only clearly documented accepted blocked states if any remain.

### Claude's Discretion

- Exact UAT template wording, headings, and evidence-link formatting as long as the provider-specific sections remain explicit and audit-friendly.
- Exact split of which provider pair lives in `19-01` versus `19-02`, as long as `19-01` covers Ollama/WebLLM and `19-02` covers Gateway/LM Studio.
- Exact wording used in the milestone audit and requirements reconciliation when translating UAT outcomes into final archive-readiness language.

### Deferred Ideas (OUT OF SCOPE)

None — this phase is the explicit endpoint-UAT closure boundary for the remaining milestone gaps.
</user_constraints>

<phase_requirements>

## Phase Requirements

| ID       | Description                                                                                                                                                                     | Research Support                                                                                                                                                      |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AISDK-01 | User can enable an AI SDK-backed Ollama provider and run fallback translation against the configured local Ollama endpoint and model.                                           | Use the existing Ollama provider, require a real live translation when the endpoint is reachable, and record the endpoint/model plus pass or truthful block evidence. |
| AISDK-02 | User can enable an AI SDK-backed Browser AI WebLLM provider and run fallback translation inside the browser runtime while preserving the existing offscreen execution boundary. | Use the offscreen WebLLM host and live browser runtime checks, and record whether the environment is truly blocked or the translation succeeds.                       |
| AISDK-03 | User can enable an AI Gateway provider and run fallback translation against supported cloud models through configured gateway settings.                                         | Use the managed gateway provider settings and capture the configured base URL/model plus a truthful live result or explicit policy/setup block.                       |
| AISDK-04 | User can enable an LM Studio provider and run fallback translation against a configured local OpenAI-compatible endpoint.                                                       | Use the existing LM Studio provider path and record the local endpoint/model with a real live run when available or a credible blocked state.                         |

</phase_requirements>

# Phase 19: Live Provider UAT Closure - Research

**Researched:** 2026-04-13
**Domain:** Live provider UAT evidence, extension runtime verification, and milestone archive closure
**Confidence:** MEDIUM

## Summary

Phase 19 is not a provider implementation phase. It is an evidence-closure phase that turns the remaining live-provider uncertainty into archive-ready, directly citable UAT artifacts. The planner should treat the work as a documentation-plus-live-run effort: run real live checks where the environment supports them, classify blocked states truthfully where it does not, and push the final result back into the milestone audit and requirement rows without reopening provider wiring or contract work.

The decisive pattern is already established in prior phases: `provider-summary`, `release-checklist`, `route-trace`, and the existing human-UAT checklist define the language for `Pass`, `Expected blocked`, and `Regression`. Phase 19 should reuse those semantics and split the work into two plan-scoped artifacts, one for Ollama/WebLLM and one for Gateway/LM Studio. Local providers should end with real successful fallback translations when possible; browser/runtime and remote-gateway cases may legitimately close as `Expected blocked` only when the environment explanation is explicit and credible.

**Primary recommendation:** Use two plan-scoped human-UAT artifacts that cite the shared diagnostics model directly, then update `REQUIREMENTS.md` and the milestone audit from those artifacts instead of inventing a new closeout schema.

## Standard Stack

### Core

| Library                     | Version   | Purpose                                                                      | Why Standard                                                                                                  |
| --------------------------- | --------- | ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `ai`                        | `6.0.158` | Unified `generateText`/provider abstraction used by every live provider path | This is the shipped AI SDK contract that the runtime already uses for all provider-backed translation.        |
| `@ai-sdk/openai-compatible` | `2.0.41`  | OpenAI-compatible provider adapter used by LM Studio                         | LM Studio is explicitly modeled as an OpenAI-compatible local server, so this is the canonical adapter layer. |
| `ollama-ai-provider-v2`     | `3.5.0`   | Ollama provider adapter used by the local Ollama runtime                     | This is the shipped Ollama integration and is the correct bridge to the official Ollama API.                  |
| `@browser-ai/web-llm`       | `2.1.7`   | Browser-side WebLLM provider used by the offscreen host                      | This is the project’s browser-runtime provider layer for WebLLM-backed fallback translation.                  |
| `@mlc-ai/web-llm`           | `0.2.82`  | Underlying browser WebLLM engine/runtime                                     | WebLLM still depends on the browser-side MLCEngine runtime for real inference and browser capability checks.  |

### Supporting

| Library         | Version   | Purpose                            | When to Use                                                                                |
| --------------- | --------- | ---------------------------------- | ------------------------------------------------------------------------------------------ |
| `anylang`       | `3.3.3`   | Existing translation adapter layer | Use for context when tracing how live provider results feed the unified fallback pipeline. |
| `domtranslator` | `1.3.1`   | DOM translation engine             | Use only as supporting context for live page behavior; Phase 19 does not redesign it.      |
| `wxt`           | `0.20.20` | Extension runtime/build toolchain  | Use for the extension preflight checks that bracket the live UAT runs.                     |

### Alternatives Considered

| Instead of                                                    | Could Use                                            | Tradeoff                                                                                                             |
| ------------------------------------------------------------- | ---------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| Plan-scoped human-UAT artifacts                               | One milestone-wide combined provider note            | Easier to write, but it obscures provider-specific evidence and makes audit linkage ambiguous.                       |
| Existing `Pass` / `Expected blocked` / `Regression` semantics | A new phase-19-only status taxonomy                  | A new taxonomy would drift from the shared diagnostics language and complicate requirement reconciliation.           |
| Manual browser/runtime runs plus existing diagnostics         | Custom shell probes or ad hoc scripts for everything | Custom probes cannot prove the real extension flow, offscreen behavior, or truthful diagnostics that Phase 19 needs. |

**Installation:**

```bash
No new packages are required for Phase 19.
Use `vp info <package>` or `vp install` only if the workspace versions drift.
```

**Version verification:** Current registry versions were verified on 2026-04-13 with `vp info`:

- `ai` `6.0.158` published 2 days ago
- `@ai-sdk/openai-compatible` `2.0.41` published 5 days ago
- `@browser-ai/web-llm` `2.1.7` published 3 weeks ago
- `ollama-ai-provider-v2` `3.5.0` published 3 weeks ago
- `@mlc-ai/web-llm` `0.2.82` published a month ago
- `anylang` `3.3.3` published 3 weeks ago
- `domtranslator` `1.3.1` published 8 months ago

## Architecture Patterns

### Recommended Project Structure

```text
.planning/phases/19-live-provider-uat-closure/
├── 19-CONTEXT.md
├── 19-RESEARCH.md
├── 19-01-PLAN.md
├── 19-01-HUMAN-UAT.md
├── 19-02-PLAN.md
├── 19-02-HUMAN-UAT.md
└── 19-VERIFICATION.md
```

### Pattern 1: Plan-Scoped Human UAT

**What:** Write one provider-specific human-UAT artifact per plan, with explicit sections for setup state, action taken, observed result, and final classification.
**When to use:** Every time the phase needs to close live endpoint evidence without collapsing distinct provider outcomes into one combined note.
**Example:**

```md
### Ollama

- Setup state: reachable local endpoint, selected model, browser session context
- Action taken: live fallback translation run
- Observed result: translated text succeeded
- Final classification: Pass
- Evidence: route trace, screenshot, milestone audit link
```

### Pattern 2: Truthful Block Classification

**What:** Allow `Expected blocked` only when the environment/setup explanation and diagnostics are both explicit and credible.
**When to use:** WebLLM browser/runtime limits, remote gateway policy/setup limits, or any other real environment block that is honestly explained.
**Example:**

```md
### WebLLM

- Setup state: Chrome installed, WebGPU support not confirmed
- Action taken: attempted live browser runtime initialization
- Observed result: runtime unsupported in current environment
- Final classification: Expected blocked
```

### Pattern 3: Audit-First Evidence Linking

**What:** End each UAT artifact with direct links to the requirement row and the milestone audit update that will consume it.
**When to use:** Always. Phase 19 exists to eliminate partial evidence rows, not merely to describe them.
**Example:**

```md
Evidence links:

- `REQUIREMENTS.md` row: AISDK-01
- `v1.2-MILESTONE-AUDIT.md` live provider proof row
- plan summary: `19-01-SUMMARY.md`
```

### Anti-Patterns to Avoid

- **Milestone-wide prose note:** It hides provider-by-provider outcomes and makes `Expected blocked` impossible to audit cleanly.
- **New status vocabulary:** Do not invent extra labels for this phase; stay on the established `Pass` / `Expected blocked` / `Regression` boundary.
- **Setup-only closure:** A configured endpoint is not proof. Local Ollama and LM Studio should end in real translation success when the environment allows it.
- **Silent downgrade of failure:** If the provider should have been runnable, or the diagnostics lie, the result is a `Regression`, not a softer label.

## Don't Hand-Roll

| Problem                      | Don't Build                                  | Use Instead                                                                                    | Why                                                                                    |
| ---------------------------- | -------------------------------------------- | ---------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| Provider classification      | A new ad hoc status system                   | `release-checklist.ts` semantics plus the phase decisions in `19-CONTEXT.md`                   | The project already has the exact truth vocabulary Phase 19 needs.                     |
| Provider readiness wording   | Fresh copy for pass/block states             | `provider-summary.ts` and existing route-trace wording                                         | The milestone audit needs consistency with the surfaces users already saw in Phase 17. |
| Live endpoint probing policy | Custom shell scripts that redefine readiness | The existing provider `getStatus` / `translate` paths and the live browser/operator UAT itself | The phase needs real extension behavior, not a parallel verification mini-framework.   |
| Milestone reconciliation     | A separate tracker for the live checks       | `REQUIREMENTS.md` plus `v1.2-MILESTONE-AUDIT.md` updates                                       | The goal is archive-ready traceability, not another shadow inventory.                  |

**Key insight:** Phase 19 is an evidence-chain problem, not a provider-engineering problem. The hardest part is preserving truth across setup state, runtime diagnostics, and the final archive audit.

## Common Pitfalls

### Pitfall 1: Counting setup as success

**What goes wrong:** The provider is enabled and configured, but no real translation actually happened.
**Why it happens:** It is easy to confuse “ready” with “proven”.
**How to avoid:** Require an explicit translation attempt for Ollama, LM Studio, and Gateway when the environment is available.
**Warning signs:** The artifact mentions endpoint values but not an actual translation result.

### Pitfall 2: Treating blocked browser/runtime support as a failure

**What goes wrong:** WebLLM gets marked as broken when the real issue is a legitimate environment limitation.
**Why it happens:** Browser/WebGPU availability is environment-sensitive and easy to overstate.
**How to avoid:** Use `Expected blocked` only when the browser/runtime explanation is explicit and the diagnostics agree.
**Warning signs:** The artifact says “failed” without naming WebGPU/browser support details.

### Pitfall 3: Losing audit linkage

**What goes wrong:** The UAT doc is informative but cannot be cited directly from the audit or requirement table.
**Why it happens:** Evidence is written as prose without a back-link plan.
**How to avoid:** End every plan artifact with direct links to the specific requirement rows and audit updates it supports.
**Warning signs:** The audit still says “partial” after the UAT doc exists.

### Pitfall 4: Reopening implementation scope

**What goes wrong:** The phase drifts into provider fixes or contract refactors because the live run exposed a gap.
**Why it happens:** Live verification often reveals unrelated implementation work.
**How to avoid:** Keep Phase 19 strictly on evidence closure; any real runtime regression that needs code changes becomes a follow-up gap, not a hidden fix.
**Warning signs:** The plan starts talking about provider architecture instead of proof artifacts.

## Code Examples

Verified patterns from the shipped runtime and official docs:

### AI SDK provider boundary

```ts
// Source: /Users/zhangxueai/Projects/idea/translate/apps/extension/src/lib/ai/providers/ollama.ts
const provider = createOllama({
  baseURL: normalizeOllamaProviderBaseUrl(rootBaseUrl),
  compatibility: "strict",
});

return provider.chat(modelId);
```

### OpenAI-compatible local server boundary

```ts
// Source: /Users/zhangxueai/Projects/idea/translate/apps/extension/src/lib/ai/providers/lmstudio.ts
const provider = createOpenAICompatible({
  name: "lmstudio",
  baseURL,
});

return provider.chatModel(modelId);
```

### Gateway provider boundary

```ts
// Source: /Users/zhangxueai/Projects/idea/translate/apps/extension/src/lib/ai/providers/gateway.ts
const provider = createGateway({
  baseURL: normalizeBaseUrl(baseUrl, baseUrl),
});

return provider.languageModel(modelId);
```

### WebLLM browser-runtime boundary

```ts
// Source: /Users/zhangxueai/Projects/idea/translate/apps/extension/src/lib/ai/runtime/browser-ai-webllm.ts
const model = createBrowserAiWebLlmModel(modelId, {
  initProgressCallback: applyInitProgress,
});

await generateText({
  model,
  system,
  messages,
});
```

### State of the Art

| Old Approach                           | Current Approach                                           | When Changed                  | Impact                                                                                              |
| -------------------------------------- | ---------------------------------------------------------- | ----------------------------- | --------------------------------------------------------------------------------------------------- |
| Summary-only phase closeout            | Plan-scoped human UAT plus direct audit linkage            | Phase 19 boundary             | Audit can cite the live evidence itself instead of inferring closure from implementation summaries. |
| “Blocked” as a vague failure state     | `Expected blocked` with explicit environment explanation   | Phase 17 -> Phase 19 boundary | Browser/runtime and gateway policy limits can be truthful without being mislabeled as regressions.  |
| Provider-specific translation plumbing | AI SDK-backed provider adapters behind the shared contract | Phase 13-15                   | The live UAT now tests the shipped runtime contract instead of old provider-specific code paths.    |

**Deprecated/outdated:**

- Milestone-wide combined provider note: replaced by per-plan human-UAT artifacts because provider outcomes need to be independently auditable.
- Setup-only proof for local providers: outdated because Ollama and LM Studio should attempt real live translation when the environment supports it.

## Open Questions

1. **Which exact endpoint/model combinations will be available at execution time?**
   - What we know: Ollama and LM Studio must use their configured local endpoints and models when reachable.
   - What’s unclear: The actual machine or operator environment that will run Phase 19 is not fixed here.
   - Recommendation: Make the artifact record the exact endpoint/model and whether they were operator-provided or defaults.

2. **Will WebLLM have a WebGPU-capable browser on the execution machine?**
   - What we know: WebLLM may close as `Expected blocked` when browser/runtime support is missing.
   - What’s unclear: Current research only confirms Chrome is installed, not that WebGPU is usable in the live UAT session.
   - Recommendation: Attempt the live run first, then classify truthfully based on the browser diagnostics.

3. **Is a gateway endpoint actually configured for the live run?**
   - What we know: Gateway may close as `Expected blocked` if policy/setup or environment blocks it truthfully.
   - What’s unclear: The current repo state does not expose a real remote gateway endpoint to test against.
   - Recommendation: Treat this as operator-supplied live configuration or a credible blocked case, not as an implementation gap.

## Environment Availability

| Dependency             | Required By                          | Available  | Version    | Fallback                                                                                                     |
| ---------------------- | ------------------------------------ | ---------- | ---------- | ------------------------------------------------------------------------------------------------------------ |
| `vp` / Vite+           | Extension preflight and smoke checks | ✓          | `0.1.13`   | `vp run extension#check`, `vp run extension#test`, `vp run extension#build`                                  |
| Node.js                | Extension tooling                    | ✓          | `v24.14.1` | None                                                                                                         |
| npm                    | Registry/version inspection support  | ✓          | `11.11.0`  | None                                                                                                         |
| Google Chrome          | Browser-side UAT and WebLLM runtime  | ✓          | —          | Use a WebGPU-capable Chrome session for live UAT                                                             |
| Ollama server          | `AISDK-01` live Ollama proof         | ✗          | —          | Run against a reachable local Ollama endpoint; otherwise record truthful block evidence                      |
| LM Studio server       | `AISDK-04` live LM Studio proof      | ✗          | —          | Run against a reachable local OpenAI-compatible LM Studio endpoint; otherwise record truthful block evidence |
| Gateway endpoint       | `AISDK-03` live gateway proof        | ✗          | —          | Use an operator-provided gateway base URL and model; otherwise record truthful block evidence                |
| WebGPU browser runtime | `AISDK-02` live WebLLM proof         | Unverified | —          | Use a browser/runtime that exposes WebGPU; otherwise record `Expected blocked` with diagnostics              |

**Missing dependencies with no fallback:**

- None. Every live-provider gap has an explicit truthful block path if the environment is not available.

**Missing dependencies with fallback:**

- Ollama server, LM Studio server, Gateway endpoint, and WebGPU browser runtime are all external/environment-dependent and can be captured as truthful blocked states when they are not available.

## Validation Architecture

### Test Framework

| Property           | Value                                                                       |
| ------------------ | --------------------------------------------------------------------------- |
| Framework          | Manual human-UAT plus existing Vite+ extension checks                       |
| Config file        | `apps/extension/package.json` and `.planning/config.json`                   |
| Quick run command  | `vp run extension#check && vp run extension#test`                           |
| Full suite command | `vp run extension#check && vp run extension#test && vp run extension#build` |

### Phase Requirements → Test Map

| Req ID   | Behavior                                                                                             | Test Type          | Automated Command                                                          | File Exists? |
| -------- | ---------------------------------------------------------------------------------------------------- | ------------------ | -------------------------------------------------------------------------- | ------------ |
| AISDK-01 | Live Ollama fallback translation against a reachable local endpoint and selected model.              | manual / human UAT | `none — requires a live Ollama server and browser session`                 | ❌           |
| AISDK-02 | Live WebLLM fallback translation inside the browser runtime while preserving the offscreen boundary. | manual / human UAT | `none — requires a WebGPU-capable browser and live extension session`      | ❌           |
| AISDK-03 | Live gateway fallback translation against a configured cloud gateway.                                | manual / human UAT | `none — requires a configured gateway base URL, model, and network access` | ❌           |
| AISDK-04 | Live LM Studio fallback translation against a configured local OpenAI-compatible endpoint.           | manual / human UAT | `none — requires a live LM Studio server and browser session`              | ❌           |

### Sampling Rate

- **Per task commit:** rerun `vp run extension#check` and `vp run extension#test` if any code or settings change is made alongside the UAT work.
- **Per wave merge:** rerun `vp run extension#check && vp run extension#test && vp run extension#build` before the final archive update.
- **Phase gate:** The four provider UAT artifacts must exist, be directly cited by the audit, and resolve every remaining `AISDK-01` through `AISDK-04` row to either `Pass` or allowed `Expected blocked`.

### Wave 0 Gaps

- [ ] `19-01-HUMAN-UAT.md` — human-UAT artifact for Ollama and Browser AI WebLLM
- [ ] `19-02-HUMAN-UAT.md` — human-UAT artifact for AI Gateway and LM Studio
- [ ] `19-VERIFICATION.md` or equivalent archive-close report — final milestone evidence handoff

## Sources

### Primary (HIGH confidence)

- [Phase 19 context](/Users/zhangxueai/Projects/idea/translate/.planning/phases/19-live-provider-uat-closure/19-CONTEXT.md) - locked provider-closeout decisions and artifact shape.
- [Phase 19 discussion log](/Users/zhangxueai/Projects/idea/translate/.planning/phases/19-live-provider-uat-closure/19-Discussion.md) - selected tradeoffs and rejected alternatives.
- [Milestone audit](/Users/zhangxueai/Projects/idea/translate/.planning/v1.2-MILESTONE-AUDIT.md) - remaining live-provider evidence gaps.
- [Requirements traceability](/Users/zhangxueai/Projects/idea/translate/.planning/REQUIREMENTS.md) - AISDK-01 through AISDK-04 still assigned to Phase 19.
- [Phase 17 human UAT](/Users/zhangxueai/Projects/idea/translate/.planning/phases/17-diagnostics-and-verification-closeout/17-HUMAN-UAT.md) - canonical manual verification shape and classification rules.
- [Phase 17 verification](/Users/zhangxueai/Projects/idea/translate/.planning/phases/17-diagnostics-and-verification-closeout/17-VERIFICATION.md) - final diagnostics/closeout boundary to build on.
- [Phase 18 verification](/Users/zhangxueai/Projects/idea/translate/.planning/phases/18-milestone-verification-backfill/18-VERIFICATION.md) - explicit statement that live provider endpoint proof remains in Phase 19.
- [provider-summary.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/lib/shared/provider-summary.ts) - readiness wording and diagnostics surface contract.
- [release-checklist.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/lib/shared/release-checklist.ts) - classification semantics for blocked, warning, and blocking states.
- [settings.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/lib/storage/settings.ts) - provider settings shape and default endpoint/model fields.
- [providers/base.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/lib/translation/providers/base.ts) - provider metadata and setup requirement definitions.
- [ollama.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/lib/ai/providers/ollama.ts) - local Ollama execution path.
- [browser-ai-webllm.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/lib/ai/runtime/browser-ai-webllm.ts) - browser WebLLM generation helper.
- [webllm-offscreen-host.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/lib/ai/runtime/webllm-offscreen-host.ts) - offscreen-owned lifecycle and diagnostics.
- [gateway.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/lib/ai/providers/gateway.ts) - gateway execution path.
- [lmstudio.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/lib/ai/providers/lmstudio.ts) - LM Studio OpenAI-compatible execution path.
- [package.json](/Users/zhangxueai/Projects/idea/translate/apps/extension/package.json) - shipped extension dependency set.
- [pnpm-workspace.yaml](/Users/zhangxueai/Projects/idea/translate/pnpm-workspace.yaml) - current workspace catalog versions.

### Secondary (MEDIUM confidence)

- https://ai-sdk.dev/docs/reference/ai-sdk-core/generate-text - `generateText()` contract used by all provider paths.
- https://ai-sdk.dev/providers/community-providers/ollama - official Ollama provider pattern and `createOllama()` usage.
- https://ai-sdk.dev/docs/getting-started/svelte - official `createGateway()` usage in the AI SDK.
- https://ai-sdk.dev/docs/guides/providers/openai-functions - OpenAI-compatible provider behavior relevant to LM Studio.
- https://lmstudio.ai/docs/developer/openai-compat/structured-output - LM Studio server and OpenAI-compatible endpoint behavior.
- https://llm.mlc.ai/ - MLC LLM / WebLLM browser-runtime overview and WebGPU-backed engine behavior.

### Tertiary (LOW confidence)

- `vp info` registry output for `ai`, `@ai-sdk/openai-compatible`, `@browser-ai/web-llm`, `ollama-ai-provider-v2`, `@mlc-ai/web-llm`, `anylang`, and `domtranslator` - current published versions and publish dates used for stack verification.
- https://github.com/jakobhoeg/browser-ai#readme - package homepage reported by the registry for `@browser-ai/web-llm`; exact package-specific upstream docs were not separately confirmed in this pass.

## Metadata

**Confidence breakdown:**

- Standard stack: MEDIUM - core provider versions were verified from the registry, but the browser-provider ecosystem is less directly documented than the AI SDK and LM Studio/Ollama paths.
- Architecture: HIGH - the phase boundary, audit gaps, and human-UAT shape are explicit in the repository and prior phase artifacts.
- Pitfalls: HIGH - release-checklist semantics, provider-summary wording, and manual UAT precedent are already established in the repo.

**Research date:** 2026-04-13
**Valid until:** 2026-05-13

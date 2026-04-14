# Phase 17: Diagnostics and Verification Closeout - Research

**Researched:** 2026-04-12
**Domain:** Extension diagnostics, route-trace truthfulness, provider-aware verification for the AI SDK-backed runtime
**Confidence:** HIGH

<user_constraints>

## User Constraints (from CONTEXT.md)

### Locked Decisions

### Provider readiness storytelling

- **D-01:** Keep the dashboard as the setup and steady-state summary surface, while the page debug panel remains the page-specific runtime truth surface for current-tab execution and recent provider attempts.
- **D-02:** When a provider is unusable, lead with a short plain-language reason plus the next action instead of leading with raw technical state.
- **D-03:** Visually distinguish provider classes so users can quickly tell local server, browser runtime, gateway, and OpenAI-compatible paths apart.
- **D-04:** Treat degraded providers as non-blocking when fallback truth remains clear, but explain the degradation and fallback path explicitly.

### Route-trace detail level

- **D-05:** Optimize route traces for human explanation of the final decision path rather than for raw event logging.
- **D-06:** Always show a short reason code plus one human-readable sentence for skipped or blocked provider attempts.
- **D-07:** Include cache, batch, and restore details directly in the main route-trace story only when they materially affected the outcome.
- **D-08:** Present provider identity as a friendly provider name first, with truthful transport, base URL, and model variant details in supporting text rather than as the primary label.

### Verification shape

- **D-09:** Automated verification for this phase should focus on stable contract truthfulness: provider readiness summaries, route-trace semantics, fallback and downgrade classification, and offscreen dispatch behavior.
- **D-10:** Manual milestone-close verification must explicitly cover dynamic DOM translation, restore-original behavior on real pages, local-first ordering on actual sites, and remote-provider posture.
- **D-11:** The manual verification artifact should be a concise operator checklist keyed to expected observable outcomes and how to classify failures.
- **D-12:** A provider that is intentionally blocked by policy or setup still counts as passing verification when the UI and trace explain that block truthfully.

### Failure classification and ship gating

- **D-13:** Ship gating should focus on truthfulness and regression risk rather than requiring every provider to be runnable in every environment.
- **D-14:** Policy-blocked or setup-required remote providers are expected blocked states, not regressions, when surfaced clearly.
- **D-15:** Unsupported-environment states such as WebLLM browser limitations are acceptable when the UI, summaries, and route traces stay truthful and fallback behavior remains coherent.
- **D-16:** If one enabled provider is degraded but routing falls back cleanly, treat it as a warning or review item unless diagnostics or fallback behavior are misleading.

### the agent's Discretion

- Exact wording, badges, and presentation hierarchy for readiness and route-trace summaries as long as the decisions above remain true.
- Exact test-file split between provider-summary, route-trace, release-checklist, pipeline, and offscreen verification seams.
- Whether cache, batch, or restore signals are surfaced as inline annotations, supporting detail lines, or compact badges when they materially affect outcomes.

### Deferred Ideas (OUT OF SCOPE)

None — discussion stayed within phase scope.
</user_constraints>

<phase_requirements>

## Phase Requirements

| ID      | Description                                                                                                                                    | Research Support                                                                                                                                                                                               |
| ------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| CONF-02 | User can see readiness, selected provider, and failure reasons for AI SDK-backed providers in the existing dashboard and diagnostics surfaces. | Reuse `buildProviderSummaries`, `getRuntimeSummary`, `getPageDebugPanelSnapshot`, and existing Settings/Page Debug surfaces; extend wording and classification instead of building a new diagnostics model.    |
| COMP-02 | Existing translation fallback, restore, and offscreen execution flows continue to pass verification with AI SDK-backed providers enabled.      | Extend route-trace, release-checklist, pipeline, router, and offscreen tests; add a concise human UAT checklist for dynamic DOM, restore, local-first ordering, and expected blocked/degraded provider states. |

</phase_requirements>

## Summary

Phase 17 is not a new-provider phase. The codebase already has the right ownership seams: provider readiness is centralized in [`provider-summary.ts`](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/lib/shared/provider-summary.ts), route choice truth is centralized in [`pipeline.ts`](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/lib/translation/pipeline.ts) and [`route-trace.ts`](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/lib/translation/route-trace.ts), dashboard aggregation is centralized in [`runtime-summary.ts`](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/lib/shared/runtime-summary.ts), and ship-readiness classification is centralized in [`release-checklist.ts`](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/lib/shared/release-checklist.ts). Planning should therefore focus on tightening explanation quality and verification coverage across these existing seams.

The largest implementation gap is on the dashboard side, not the page debug side. The page debug panel already shows selected provider, transport, outcome, DOM state, and per-attempt reason codes. By contrast, the dashboard `diagnostics.providerSummary` currently flattens each provider into a simple `"name: state - detail"` string, which is too weak for `CONF-02` because it does not clearly surface next action, provider class, selected provider context, or distinction between regression vs expected blocked posture. The second gap is release classification: current `buildReleaseChecklist()` hard-blocks setup-gapped remote/local providers, which conflicts with Phase 17 decisions that truthful policy/setup-blocked states can still count as verification passes.

The planning split should stay exactly as the roadmap suggests. `17-01` should harden shared provider/readiness storytelling and route-trace presentation in existing UI surfaces. `17-02` should harden automated contract tests and add a short milestone-close operator checklist that separates true regressions from expected skips, unsupported environments, and degraded-but-truthful fallback routes.

**Primary recommendation:** Treat Phase 17 as a truthfulness-and-classification closeout on top of existing seams, not as a new observability subsystem.

## Project Constraints (from AGENTS.md)

- Use `vp` for package, test, check, build, and task execution. Do not use `pnpm`, `npm`, or `yarn` directly.
- Prefer `vp run extension#check` and `vp run extension#build` before wrap-up for extension work.
- Extension source lives under `apps/extension/src`, with WXT entrypoints under `src/entrypoints` and shared runtime logic under `src/lib`.
- Use `~/*` imports consistently inside shared extension source.
- Preserve `Native First`: native site switching must remain the primary route; translation providers remain fallback/enhancer only.
- Keep browser capability and permission checks in `src/lib/browser`.
- Keep UI surfaces focused on presentation and user actions; heavy logic belongs in `lib`, `background`, or `offscreen`.
- Svelte analysis/editing must use the Svelte MCP tooling. `svelte-autofixer` reported no issues on the two Phase 17 surfaces.

## Standard Stack

### Core

| Library / Seam              | Version   | Purpose                                                        | Why Standard                                                                                                                      |
| --------------------------- | --------- | -------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `ai`                        | `6.0.158` | Existing AI SDK core already backing provider execution        | The milestone is already on the unified AI SDK contract; Phase 17 should explain that runtime, not replace it.                    |
| `@ai-sdk/openai-compatible` | `2.0.41`  | Gateway / LM Studio OpenAI-compatible transport layer          | Keeps endpoint/model/base URL handling consistent with current provider identity and trace rules.                                 |
| `ollama-ai-provider-v2`     | `3.5.0`   | Ollama provider implementation                                 | Already adopted in earlier phases; diagnostics must report its readiness truthfully instead of re-implementing status logic.      |
| `@browser-ai/web-llm`       | `2.1.7`   | Browser AI WebLLM provider integration                         | Existing browser-runtime path and offscreen lifecycle depend on it; verification must preserve unsupported/degraded explanations. |
| `wxt`                       | `0.20.20` | MV3 extension framework and offscreen/content-script packaging | Existing dashboard, content, and offscreen seams are built around WXT conventions; Phase 17 should stay within them.              |
| `svelte`                    | `5.55.0`  | Dashboard and page-debug surfaces                              | Existing UI already renders the right concepts; Phase 17 is wording/layout/classification work, not framework work.               |

### Supporting

| Library / Seam         | Version        | Purpose                                                         | When to Use                                                                                                                      |
| ---------------------- | -------------- | --------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `anylang`              | `3.3.3`        | Existing adapter/batch path used by unified translation runtime | Use only through current route/pipeline seams; Phase 17 should verify its trace identity survives, not expose adapter internals. |
| `domtranslator`        | `1.3.1`        | DOM translation / persistent restore engine                     | Use as the restore/dynamic DOM verification seam for manual closeout scenarios.                                                  |
| `vite-plus`            | `0.1.14` local | Project toolchain wrapper for tests/check/build                 | Use for all validation commands and avoid direct Vitest/Vite package-manager invocations.                                        |
| `provider-summary.ts`  | repo seam      | Shared provider readiness and action wording                    | This is the correct place to enrich plain-language reason + next action.                                                         |
| `runtime-summary.ts`   | repo seam      | Shared dashboard/runtime aggregation                            | This is the correct place to carry selected-provider and release-checklist truth into the dashboard.                             |
| `release-checklist.ts` | repo seam      | Severity-shaped ship-readiness classification                   | This is the correct place to encode “expected blocked” vs “true regression” policy.                                              |

### Alternatives Considered

| Instead of                                               | Could Use                                                                            | Tradeoff                                                                                                                     |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------- |
| Extending `provider-summary.ts` and `runtime-summary.ts` | Surface-specific formatting in `SettingsPage.svelte` and `DebugPanelLauncher.svelte` | Faster short-term, but creates divergent readiness logic and breaks the shared truth model.                                  |
| Extending `latestRouteTrace` presentation                | Adding a new telemetry/logging subsystem                                             | Adds complexity without improving milestone-close explainability.                                                            |
| Reclassifying release truth in `release-checklist.ts`    | Manual interpretation only in docs/UAT                                               | Too fragile; ship-gate semantics belong in code so stable contract tests can verify them.                                    |
| Focused unit tests plus manual checklist                 | New end-to-end automation harness                                                    | Overkill for this phase; current repo already has strong unit seams and the real-page flows are inherently human-observable. |

**Installation:**

```bash
vp install
```

**Version verification:** Installed workspace versions were verified from `vp ls --depth 0` on 2026-04-12. No dependency additions are recommended for Phase 17, so registry publish-date verification is not required to plan this phase well.

## Architecture Patterns

### Recommended Project Structure

```text
apps/extension/src/
├── lib/shared/                 # Provider summaries, runtime summary, release checklist
├── lib/translation/            # Route trace, router, pipeline, provider status
├── lib/messaging/              # Offscreen task handling and RPC seams
├── entrypoints/dashboard/      # Settings/dashboard diagnostics surface
└── entrypoints/page-language.content/ui/  # Current-tab debug truth surface
```

### Pattern 1: Shared Diagnostics Model, Surface-Specific Rendering

**What:** Keep provider readiness, selected provider context, release classification, and route-trace semantics in shared TypeScript seams. Svelte surfaces only decide hierarchy and wording emphasis.
**When to use:** Any time the same provider truth must appear in both the dashboard and the page debug panel.
**Example:**

```ts
// Source: apps/extension/src/lib/shared/runtime-summary.ts
releaseChecklist: buildReleaseChecklist({
  nativeSupported,
  providers,
  latestRouteTrace,
  fallbackTranslationState,
}),
verificationHighlights: buildVerificationHighlights({
  latestRouteTrace,
  providers,
  fallbackTranslationState,
  webllmRuntimeState,
}),
```

### Pattern 2: Route Trace Is the Runtime Source of Truth

**What:** Use `latestRouteTrace` and its `attempts`, `selectedProvider`, `selectedTransport`, `outcome`, `domTranslationState`, and fallback flags as the canonical explanation of what happened.
**When to use:** Any selected-provider, failure-reason, or downgrade explanation shown to the user.
**Example:**

```ts
// Source: apps/extension/src/lib/translation/pipeline.ts
latestRouteTrace = {
  ...latestRouteTrace,
  selectedProvider: fallbackRoute.providerId,
  selectedTransport: fallbackRoute.providerContext.transport,
  selectedProviderVariant: routedContext.providerVariant,
  selectionReason,
  attempts: attemptedProviders.map((attempt) => ({ ...attempt })),
  fallbackTriggered: true,
  primaryFailureReason: failureReason,
};
```

### Pattern 3: Human-Readable Attempt Reasons Over Raw Telemetry

**What:** Every skipped or blocked attempt should carry a short reason code and one human sentence.
**When to use:** Route attempt lists, release checklist summaries, dashboard provider summaries, and operator verification docs.
**Example:**

```ts
// Source: apps/extension/src/entrypoints/page-language.content/ui/DebugPanelLauncher.svelte
{#each routeAttempts as attempt}
  <Badge variant="outline">{formatRuntimeLabel(attempt.reasonCode ?? "unknown")}</Badge>
  <p class="mt-2 leading-6 text-muted-foreground">{attempt.reason}</p>
{/each}
```

### Pattern 4: Severity-Shaped Verification Instead of Flat Pass/Fail

**What:** A truthful expected blocked/degraded state should become `ready` or `needs-review`, not automatically `blocked`.
**When to use:** Release checklist and milestone-close validation policy.
**Example:**

```ts
// Source: apps/extension/src/lib/shared/release-checklist.ts
{
  id: "transport-downgrade-visible",
  severity: "warning",
  status:
    blockedTransportAttempts.length > 0 || input.latestRouteTrace?.fallbackTriggered
      ? "needs-review"
      : "ready",
}
```

### Anti-Patterns to Avoid

- **Re-deriving readiness in Svelte:** Do not rebuild provider reasoning inside `SettingsPage.svelte` or `DebugPanelLauncher.svelte`; extend shared summaries instead.
- **Treating setup-required as automatic failure:** Phase 17 decisions explicitly reject this when the UI/trace is truthful.
- **Adding a new diagnostics screen:** The milestone is closing with existing surfaces, not expanding product scope.
- **Using recent logs as the primary explanation surface:** Logs are supporting evidence; provider summary and route trace are the user-facing truth.
- **Hiding provider identity behind generic labels:** `providerId + transport + baseUrl + model` must remain truthful, with friendly labels first and technical identity second.

## Don't Hand-Roll

| Problem                       | Don't Build                       | Use Instead                                                                | Why                                                                               |
| ----------------------------- | --------------------------------- | -------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| Provider readiness wording    | New per-surface readiness objects | `buildProviderSummaries()` and `ProviderSummary.detail/actionLabel/badges` | The repo already centralizes readiness, transport, setup, and pair support there. |
| Selected-provider explanation | Ad hoc string concatenation in UI | `latestRouteTrace`, `summarizeLatestRouteTrace()`, and `selectionReason`   | Prevents drift between dashboard, debug panel, and tests.                         |
| Ship gating                   | Manual human-only judgment        | `buildReleaseChecklist()` plus manual checklist artifact                   | The blocking vs warning policy needs stable automated contract coverage.          |
| Offscreen verification        | New offscreen harness             | Existing `offscreen-handlers.ts`, `dispatcher.ts`, and tests               | The contract seam already exists and is testable.                                 |
| Real-page verification format | Long prose QA report              | Short operator checklist keyed to expected observable outcomes             | Matches D-11 and keeps phase-close verification actionable.                       |

**Key insight:** Phase 17 succeeds by tightening the project-owned truth model, not by inventing a richer telemetry system.

## Common Pitfalls

### Pitfall 1: Leaving the Dashboard on Flat `name: state - detail` Strings

**What goes wrong:** The dashboard remains technically correct but fails `CONF-02` because readiness, next action, provider class, and selected-provider context are not surfaced clearly enough.
**Why it happens:** `createDiagnostics()` currently maps providers to a single text line.
**How to avoid:** Promote structured summary lines or grouped fields from shared provider/runtime summary code before touching Svelte markup.
**Warning signs:** The page debug panel is clearly informative, but the dashboard still looks like a log dump.

### Pitfall 2: Making Policy or Setup Blocks Look Like Regressions

**What goes wrong:** Release readiness marks remote/local providers as blocking failures even when the behavior is expected and clearly explained.
**Why it happens:** Existing checklist logic currently treats setup-gapped providers as `blocked`.
**How to avoid:** Rework release classification around truthfulness, fallback continuity, and regression risk, matching D-12 through D-16.
**Warning signs:** Gateway or WebLLM unsupported states fail ship gating despite coherent fallback and truthful diagnostics.

### Pitfall 3: Diverging Dashboard and Page Debug Truth

**What goes wrong:** The dashboard says one thing, the page debug panel says another, and tests only cover one of them.
**Why it happens:** UI-only wording changes bypass shared summary seams.
**How to avoid:** Extend provider summary/runtime summary once, then feed both surfaces from the same enriched data.
**Warning signs:** Different terms are used for the same provider state or failure reason across surfaces.

### Pitfall 4: Over-testing Logs and Under-testing Contracts

**What goes wrong:** Tests become brittle and noisy while missing the actual milestone gate: truthful explanation of route choice, skips, downgrades, restore, and offscreen dispatch.
**Why it happens:** Logs are easy to assert; user-facing truth semantics are harder.
**How to avoid:** Test `ProviderSummary`, `LatestRouteTrace`, `ReleaseChecklistItem`, and offscreen task payload contracts directly.
**Warning signs:** A test breaks after a copy tweak, but no test would catch a misclassified `setup-required` vs regression state.

### Pitfall 5: Treating Manual Verification as Optional

**What goes wrong:** Automated tests pass, but real pages still fail on dynamic DOM updates, restore-original, or local-first ordering.
**Why it happens:** DOM translation, restore timing, and actual provider environment posture are only partially representable in unit tests.
**How to avoid:** Make the milestone-close operator checklist a first-class artifact in the phase output.
**Warning signs:** There is no written real-page checklist or failure classification rubric for human verification.

## Code Examples

Verified patterns from current project sources:

### Provider Summary Aggregation

```ts
// Source: apps/extension/src/lib/shared/app-settings-summary.ts
providerSummary: summary.providers.map(
  (provider) => `${provider.name}: ${provider.state} - ${provider.detail}`,
),
```

Use this as the seam to upgrade dashboard storytelling. Do not bypass it in Svelte.

### Route Trace Snapshot

```ts
// Source: apps/extension/src/lib/translation/types.ts
export interface LatestRouteTrace {
  selectedProvider?: TranslationProviderId | "native-site-switch";
  selectedTransport?: TranslationTransport;
  selectedProviderVariant?: string;
  selectionReason?: string;
  attempts: LatestRouteTraceAttempt[];
  usedOffscreen?: boolean;
  usedBatch?: boolean;
  fallbackTriggered?: boolean;
  primaryFailureReason?: string;
  domTranslationState?: "idle" | "translated" | "restoring";
  outcome:
    | "route-selected"
    | "translation-success"
    | "translation-failed"
    | "native-success"
    | "native-failed"
    | "restore-started"
    | "restore-success"
    | "restore-skipped";
}
```

### Page Debug Attempt Rendering

```svelte
<!-- Source: apps/extension/src/entrypoints/page-language.content/ui/DebugPanelLauncher.svelte -->
<Badge variant="outline">{formatRuntimeLabel(attempt.reasonCode ?? "unknown")}</Badge>
<p class="mt-2 leading-6 text-muted-foreground">{attempt.reason}</p>
```

### Offscreen Provider Context Preservation

```ts
// Source: apps/extension/src/lib/messaging/offscreen-handlers.ts
await dispatchAiTranslateBatch(
  {
    providerId: payload.providerId,
    sourceLang: payload.sourceLanguage,
    targetLang: payload.targetLanguage,
    texts: payload.texts,
    model: payload.providerContext?.model,
    baseUrl: payload.providerContext?.baseUrl,
    transport: payload.providerContext?.transport,
  },
  { currentHost: "offscreen" },
);
```

## State of the Art

| Old Approach                        | Current Approach                                                          | When Changed                                                          | Impact                                                                                                 |
| ----------------------------------- | ------------------------------------------------------------------------- | --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| Provider-specific runtime paths     | Unified AI SDK-backed translation contract plus provider-context identity | Phases 13-16, completed 2026-04-12                                    | Diagnostics and verification must now speak in provider-context truth, not adapter-specific internals. |
| Flat release pass/fail thinking     | Severity-shaped readiness with policy/setup/degraded classification       | Introduced in Phase 10, tightened by Phase 17 decisions on 2026-04-12 | Ship gating should focus on misleading behavior and regressions, not universal provider reachability.  |
| Opaque fallback explanation         | Human-readable route-trace explanation with attempt reason codes          | Phase 10 onward, reinforced by Phase 17 decisions                     | User-facing surfaces should summarize route outcome and attempts rather than expose raw logs.          |
| Custom LLM provider implementations | Official/provider-package-backed AI SDK integrations                      | Earlier milestone phases; AI SDK 6 docs are current and beta-labeled  | Phase 17 should avoid new provider abstraction churn and stay at the project-owned contract layer.     |

**Deprecated/outdated:**

- Building a separate diagnostics product for this milestone: out of scope and unnecessary.
- Treating every blocked remote/local provider as a ship blocker: contradicts the locked Phase 17 classification policy.

## Open Questions

1. **Should the dashboard also surface the current page’s latest selected provider, or only provider readiness plus highlights?**
   - What we know: `runtime-summary.ts` already carries `currentPageSummary`, `latestRouteTrace`, `releaseChecklist`, and `verificationHighlights`.
   - What's unclear: Whether `SettingsPage.svelte` should expose selected-provider truth directly in the diagnostics panels or rely on the existing page debug panel for that detail.
   - Recommendation: Keep the dashboard concise but add one explicit “latest route/provider” summary block so `CONF-02` is satisfied without requiring the user to open page debug.

2. **Which expected-blocked states should remain `warning` versus become `ready` in the release checklist?**
   - What we know: D-12 through D-16 allow policy/setup/unsupported states to pass when surfaced truthfully.
   - What's unclear: The exact threshold between “passing but noteworthy” and “still needs review”.
   - Recommendation: Keep truthful degraded paths as `needs-review` only when they materially affected the latest route or active provider; otherwise mark them `ready` with explanatory detail.

3. **How much provider identity detail belongs inline versus supporting text?**
   - What we know: D-08 requires friendly names first, with transport/base URL/model kept truthful in supporting text.
   - What's unclear: Whether supporting detail should be badges, sub-lines, or expandable copy.
   - Recommendation: Put friendly name, readiness, and next action in the main line; move transport/model/base URL/variant to badges or secondary copy.

## Environment Availability

| Dependency               | Required By                               | Available | Version                                              | Fallback                                                                                   |
| ------------------------ | ----------------------------------------- | --------- | ---------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| `vp`                     | All project validation commands           | ✓         | global `0.1.13`, local `0.1.14`                      | —                                                                                          |
| Node.js                  | WXT/Svelte/Vite+ toolchain                | ✓         | `v24.14.1`                                           | —                                                                                          |
| WXT                      | Extension build/runtime packaging         | ✓         | `0.20.20` (workspace)                                | —                                                                                          |
| Browser launcher         | Manual extension verification             | Partial   | `/usr/bin/open` found; no direct Chrome CLI detected | Open the browser manually if needed                                                        |
| Ollama local endpoint    | Live local-provider verification          | ✗         | —                                                    | Verify expected blocked/degraded diagnostics, or start Ollama before manual closeout       |
| LM Studio local endpoint | Live OpenAI-compatible local verification | ✗         | —                                                    | Verify expected blocked/degraded diagnostics, or start LM Studio before manual closeout    |
| Remote gateway endpoint  | Live remote-provider verification         | Unknown   | —                                                    | Use setup-required / policy-blocked classification scenarios when no gateway is configured |

**Missing dependencies with no fallback:**

- None for planning or code implementation.

**Missing dependencies with fallback:**

- Live Ollama success-path verification.
- Live LM Studio success-path verification.
- Live remote gateway success-path verification.

## Validation Architecture

### Test Framework

| Property           | Value                                                                             |
| ------------------ | --------------------------------------------------------------------------------- |
| Framework          | `vite-plus/test` on top of Vitest `4.1.1`                                         |
| Config file        | none explicit at repo root; tests run through `vp test` / `vp run extension#test` |
| Quick run command  | `vp run extension#test`                                                           |
| Full suite command | `vp run extension#test && vp run extension#check && vp run extension#build`       |

### Phase Requirements → Test Map

| Req ID  | Behavior                                                                                                              | Test Type     | Automated Command       | File Exists? |
| ------- | --------------------------------------------------------------------------------------------------------------------- | ------------- | ----------------------- | ------------ |
| CONF-02 | Dashboard and page diagnostics explain readiness, selected provider, and failure reasons for AI SDK-backed providers  | unit          | `vp run extension#test` | Partial      |
| COMP-02 | Fallback, restore, route classification, and offscreen execution remain truthful with AI SDK-backed providers enabled | unit + manual | `vp run extension#test` | Partial      |

### Recommended File-Level Coverage

| Area                         | Existing File                                                 | Status      | Planned Extension                                                                                                             |
| ---------------------------- | ------------------------------------------------------------- | ----------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Release classification truth | `apps/extension/src/lib/shared/release-checklist.test.ts`     | Good base   | Add expected-blocked/pass cases for gateway, LM Studio, WebLLM unsupported, and degraded fallback warning semantics.          |
| Route-trace semantics        | `apps/extension/src/lib/translation/route-trace.test.ts`      | Good base   | Add tests for restore-started / restore-skipped wording and any new summary helpers used by dashboard/UI.                     |
| Pipeline fallback truth      | `apps/extension/src/lib/translation/pipeline.test.ts`         | Good base   | Add assertions for `primaryFailureReason`, `fallbackTriggered`, batch/offscreen flags, and selected provider after downgrade. |
| Router reason-code semantics | `apps/extension/src/lib/translation/router.test.ts`           | Strong base | Reuse for expected `setup-required`, `blocked-by-policy`, `blocked-by-transport`, and local-first ordering contracts.         |
| Offscreen dispatch contract  | `apps/extension/src/lib/messaging/offscreen-handlers.test.ts` | Good base   | Add AI SDK-backed provider coverage if new diagnostic/offscreen metadata is surfaced.                                         |
| Dispatcher host selection    | `apps/extension/src/lib/ai/dispatcher.test.ts`                | Good base   | Keep as provider-host contract guardrail.                                                                                     |
| Dashboard summary contract   | no dedicated test found                                       | Gap         | Add test for `getRuntimeSummary()` / `getAppSettingsSummary()` diagnostics payload once summary shape changes.                |
| Page debug snapshot contract | no dedicated test found                                       | Gap         | Add snapshot-shaping test around `page-debug-panel.ts` if Phase 17 changes provider-attempt or route-summary payloads.        |

### Sampling Rate

- **Per task commit:** `vp run extension#test`
- **Per wave merge:** `vp run extension#test && vp run extension#check`
- **Phase gate:** `vp run extension#test && vp run extension#check && vp run extension#build` plus manual milestone-close checklist

### Wave 0 Gaps

- [ ] Add summary-contract coverage for `apps/extension/src/lib/shared/runtime-summary.ts` or `app-settings-summary.ts` so dashboard diagnostics are tested as code, not only by UI inspection.
- [ ] Add a focused test around `apps/extension/src/lib/shared/page-debug-panel.ts` if Phase 17 changes route-trace summary shaping for the debug panel.
- [ ] Add a manual verification artifact in the phase directory for dynamic DOM, restore-original, local-first ordering, remote-provider posture, and failure classification.

## Sources

### Primary (HIGH confidence)

- Local phase context and requirements:
  - [`17-CONTEXT.md`](/Users/zhangxueai/Projects/idea/translate/.planning/phases/17-diagnostics-and-verification-closeout/17-CONTEXT.md)
  - [`REQUIREMENTS.md`](/Users/zhangxueai/Projects/idea/translate/.planning/REQUIREMENTS.md)
  - [`ROADMAP.md`](/Users/zhangxueai/Projects/idea/translate/.planning/ROADMAP.md)
- Local implementation seams:
  - [`provider-summary.ts`](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/lib/shared/provider-summary.ts)
  - [`runtime-summary.ts`](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/lib/shared/runtime-summary.ts)
  - [`app-settings-summary.ts`](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/lib/shared/app-settings-summary.ts)
  - [`page-debug-panel.ts`](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/lib/shared/page-debug-panel.ts)
  - [`release-checklist.ts`](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/lib/shared/release-checklist.ts)
  - [`pipeline.ts`](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/lib/translation/pipeline.ts)
  - [`route-trace.ts`](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/lib/translation/route-trace.ts)
  - [`offscreen-handlers.ts`](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/lib/messaging/offscreen-handlers.ts)
- Local test and workspace verification:
  - `vp ls --depth 0`
  - `vp --version`
  - `vp run`

### Secondary (MEDIUM confidence)

- Official AI SDK docs: https://ai-sdk.dev/docs/ai-sdk-core/generating-text
- Official WXT docs: https://wxt.dev/guide/essentials/content-scripts.html
- Official WXT FAQ: https://wxt.dev/guide/resources/faq

## Metadata

**Confidence breakdown:**

- Standard stack: HIGH - Current workspace versions and existing repo seams were directly inspected.
- Architecture: HIGH - Shared runtime, route-trace, release-checklist, and UI seams are already in place and clearly constrain the correct plan shape.
- Pitfalls: HIGH - The most important pitfalls are visible directly in current code and tests, especially flat dashboard summaries and overly strict release blocking.

**Research date:** 2026-04-12
**Valid until:** 2026-05-12

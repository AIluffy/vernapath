# Phase 8: DOM Translation Engine Integration - Context

**Gathered:** 2026-04-05
**Status:** Ready for planning

<domain>
## Phase Boundary

Integrate `domtranslator` behind a project-owned DOM translation engine boundary so fallback translation no longer depends on manual text-node mutation. This phase keeps native-first orchestration, provider selection, and fallback session ownership inside the project, while moving node discovery, node replacement, restore, and dynamic DOM tracking to a persistent DOM engine. It does not yet expand provider setup UX, remote-provider policy, or full diagnostics surfaces.

</domain>

<decisions>
## Implementation Decisions

### DOM Engine Ownership and Cutover

- **D-01:** Phase 8 adopts a single DOM engine owner for page-node mutation. The project must not keep the legacy manual mutation path and `domtranslator` mutating the same nodes in parallel.
- **D-02:** The project continues to own fallback eligibility, provider selection, route tracing, and translation-session lifecycle.
- **D-03:** `domtranslator` becomes the owner of node-level translation application, restore mechanics, and dynamic DOM observation once fallback DOM translation starts.
- **D-04:** The migration path for this phase is a wrapper-style cutover: keep the existing project translation boundary, but replace its internal manual node-mutation implementation with a `domtranslator`-backed engine.

### Restore and State-Transition Semantics

- **D-05:** Restore is a required session semantic, not best-effort cleanup. Exiting fallback DOM translation must always attempt a complete restore of project-owned translated state.
- **D-06:** Restore must run when the user switches back to original content, when native page-language switching takes over successfully, when fallback translation is disabled, and when the active fallback session is reset or replaced.
- **D-07:** Restore logic must stay session-owned so one page state transition cannot leave stale translated ownership behind for a later session.

### Dynamic DOM and Lazy Translation Strategy

- **D-08:** Phase 8 supports persistent observation of dynamic DOM and incremental translation of newly relevant nodes instead of repeated full-page rescans.
- **D-09:** Long pages and late-loading content should use lazy scheduling where appropriate rather than aggressively translating every potential node immediately.
- **D-10:** The primary correctness goal is to avoid recursive observer loops, duplicate translation passes, and stale restore ownership; deeper performance tuning can be deferred.

### Ignore and Filter Policy

- **D-11:** Ignore and filter policy remains project-owned and is passed into the DOM engine, rather than being treated as a hidden third-party default.
- **D-12:** Phase 8 must explicitly preserve extension-owned UI and non-translatable surfaces, including the extension mount root, extension shadow UI, editable form controls, contenteditable regions, and code-like or script/style surfaces.
- **D-13:** The project may extend the filter set based on existing skip rules, but the baseline policy must be explicit and reviewable in project code.

### the agent's Discretion

- Exact wrapper/module split for the new DOM engine boundary, as long as the project remains the owner of orchestration and `domtranslator` remains the owner of node-level mechanics.
- Exact incremental scheduling strategy for new nodes, as long as it does not regress into full rescans or node-level race conditions.
- Exact shape of session-state exposure needed for truthful internal state handling before richer diagnostics arrive in Phase 10.

</decisions>

<specifics>
## Specific Ideas

- Introduce a project-local DOM engine wrapper module rather than threading `domtranslator` calls directly through the pipeline.
- Treat restore as part of the same lifecycle contract as translate, not as an optional cleanup helper.
- Keep the extension's shadow-root UI exclusion as a first-class filter input to the new engine.
- Preserve the current native-first product boundary: `domtranslator` is a fallback page engine, not a new routing authority.

</specifics>

<canonical_refs>

## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Milestone and phase scope

- `.planning/PROJECT.md` — milestone goal, native-first constraint, and provider-expansion boundary.
- `.planning/REQUIREMENTS.md` — `DOM-01`, `DOM-02`, and `DOM-03` define the acceptance boundary for Phase 8.
- `.planning/ROADMAP.md` — Phase 8 goal, success criteria, and dependency boundary with Phase 7 and Phase 9.
- `.planning/phases/06-provider-runtime-foundation/06-CONTEXT.md` — locked runtime/transport assumptions that still govern fallback execution.
- `.planning/phases/07-anylang-adapter-integration/07-CONTEXT.md` — locked provider/runtime decisions that Phase 8 must build on rather than bypass.
- `apps/extension/AGENTS.md` — extension architecture, workflow guardrails, and verification constraints.

### Existing orchestration and page-translation surfaces

- `apps/extension/src/lib/language/orchestrator.ts` — current owner of native-first state transitions and fallback orchestration.
- `apps/extension/src/lib/translation/pipeline.ts` — current manual text-node collection, mutation, and restore boundary that Phase 8 replaces internally.
- `apps/extension/src/entrypoints/page-language.content/index.ts` — extension-owned UI mounting and content-script entrypoint constraints, including shadow-root UI isolation.
- `apps/extension/src/lib/shared/runtime-summary.ts` — current runtime state surface that may need truthful fallback-session signals.

### Prior milestone research

- `.planning/research/ARCHITECTURE.md` — recommended ownership split between project orchestration, `anylang`, and `domtranslator`.
- `.planning/research/PITFALLS.md` — known risks around dual mutation ownership, dynamic DOM loops, stale restore state, and extension-UI exclusion.

</canonical_refs>

<code_context>

## Existing Code Insights

### Reusable Assets

- `apps/extension/src/lib/language/orchestrator.ts`: already owns the product-level language mode transitions and should remain the only authority for entering or leaving fallback translation mode.
- `apps/extension/src/entrypoints/page-language.content/index.ts`: already creates and isolates the extension UI through a dedicated shadow-root mount, giving Phase 8 a concrete exclusion target.
- `packages/translation-runtime`: already abstracts provider execution; Phase 8 should reuse this runtime rather than introduce a parallel translation stack.

### Established Patterns

- The extension remains `Native First`; fallback DOM translation is subordinate to verified native switching.
- Heavy or stateful translation work is expected to live behind project-owned wrappers rather than be spread through the content script entrypoint.
- Route and state transitions are expected to remain explainable; Phase 8 must not hide fallback ownership inside a third-party DOM observer without project-level control.

### Integration Points

- Replace the manual DOM mutation implementation inside the current page-translation boundary with a `domtranslator`-backed engine wrapper.
- Feed provider execution results from the existing runtime into the DOM engine instead of mutating text nodes directly in the pipeline.
- Centralize ignore/filter rules so extension UI, editable surfaces, and code/script-like regions stay untouched.
- Ensure fallback session teardown drives DOM restore before native switching or session replacement completes.

</code_context>

<deferred>
## Deferred Ideas

- Full provider setup UI, privacy guidance, and remote-provider controls belong to Phase 9.
- Rich diagnostics for DOM ownership, incremental scheduling, and restore traces belong to Phase 10.
- Broad heuristics for site-specific exclusion policy or per-site translation tuning belong to later work unless Phase 8 correctness requires a minimal rule.
- Any attempt to let both the manual path and `domtranslator` mutate live page nodes together is explicitly out of scope.

</deferred>

---

_Phase: 08-dom-translation-engine-integration_
_Context gathered: 2026-04-05_

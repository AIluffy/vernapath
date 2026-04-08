# Phase 12: Real-Page DOM Flow Closeout - Research

**Researched:** 2026-04-08
**Domain:** closing the remaining milestone-close real-page verification gaps for persistent DOM translation and restore behavior
**Confidence:** HIGH

<user_constraints>

## User Constraints (from ROADMAP + milestone audit)

### Locked Decisions

- Phase 12 exists to close the remaining real-page DOM flow verification gaps, not to reopen provider runtime or diagnostics architecture.
- The two explicit gaps are:
  - dynamic DOM updates on a real page
  - restore-original flow on a real page
- These two flows were left as residual manual verification in [10-VERIFICATION.md](/Users/zhangxueai/Projects/idea/translate/.planning/phases/10-diagnostics-and-verification/10-VERIFICATION.md) and named as open flows in [v1.1-MILESTONE-AUDIT.md](/Users/zhangxueai/Projects/idea/translate/.planning/v1.1-MILESTONE-AUDIT.md).
- This phase should prefer verification-first closeout. Code changes are only in scope if the real-page checks reveal a genuine bug.
- `OBS-02` is the only remaining pending milestone requirement and must be closed through Phase 12.
- The closeout should leave the milestone audit with no residual manual verification gap for these DOM flows.

### the agent's Discretion

- Exact choice of real page or test site, as long as the chosen page can prove late-added DOM behavior and clean restore behavior.
- Exact wording and structure of the UAT and verification artifacts, as long as the evidence chain is truthful and audit-ready.
- Whether Phase 10's verification report is updated by removing the residual note or by explicitly pointing to the new Phase 12 UAT artifact.

### Deferred Ideas (OUT OF SCOPE)

- Adding more providers, revisiting transport policy, or changing provider UX.
- Reworking the DOM engine unless real-page verification exposes a defect.
- Re-running the full milestone audit during planning. That belongs after Phase 12 execution.

</user_constraints>

<research_summary>

## Summary

Phase 12 should be treated as a **milestone-close verification phase with conditional bug-fix authority**.

The implementation side is already in place:

- [08-VERIFICATION.md](/Users/zhangxueai/Projects/idea/translate/.planning/phases/08-dom-translation-engine-integration/08-VERIFICATION.md) already proves the DOM engine boundary, persistent session lifecycle, dynamic observation, and restore contract at code level.
- [10-VERIFICATION.md](/Users/zhangxueai/Projects/idea/translate/.planning/phases/10-diagnostics-and-verification/10-VERIFICATION.md) already proves route trace diagnostics and release-readiness scaffolding, but intentionally leaves the two real-page DOM flows open as residual manual verification.
- [v1.1-MILESTONE-AUDIT.md](/Users/zhangxueai/Projects/idea/translate/.planning/v1.1-MILESTONE-AUDIT.md) narrows the milestone gap to exactly those same two flows.

That means the cleanest Phase 12 cut is a single execution plan with two sequential concerns:

1. **Reconfirm the current branch health and prepare a dedicated closeout artifact**
   Run the existing extension verification commands and create a dedicated Phase 12 UAT artifact that records the two milestone-close DOM checks rather than leaving them implicit.
2. **Execute the real-page verification and close the requirement**
   Run the dynamic DOM and restore-original checks on a real page, record the outcome in a dedicated [12-UAT.md](/Users/zhangxueai/Projects/idea/translate/.planning/phases/12-real-page-dom-flow-closeout), and then update milestone metadata so `OBS-02` is no longer pending.

If the flows pass, Phase 12 is mostly documentation and traceability closeout.
If the flows fail, Phase 12 becomes a narrow verification-driven bug-fix phase: patch the real defect, rerun the automated baseline, and then complete the closeout artifacts.

**Primary recommendation:** make Phase 12 a one-plan closeout phase that produces a dedicated real-page UAT artifact, updates verification metadata to point at that evidence, and only changes runtime code if the real-page checks expose a bug.

</research_summary>

<standard_stack>

## Standard Stack

### Core

| Artifact / Module                                                           | State    | Purpose                                        | Why Standard                                                        |
| --------------------------------------------------------------------------- | -------- | ---------------------------------------------- | ------------------------------------------------------------------- |
| `.planning/phases/10-diagnostics-and-verification/10-VERIFICATION.md`       | existing | Source of the residual manual verification gap | Defines exactly what Phase 12 must close                            |
| `.planning/v1.1-MILESTONE-AUDIT.md`                                         | existing | Milestone gap source of truth                  | Names the two remaining open flows                                  |
| `.planning/REQUIREMENTS.md`                                                 | existing | Requirement checkbox + traceability source     | `OBS-02` must move from pending to complete                         |
| `.planning/phases/12-real-page-dom-flow-closeout/12-UAT.md`                 | new      | Dedicated closeout evidence                    | Gives the milestone a real artifact for the two final human checks  |
| `.planning/phases/12-real-page-dom-flow-closeout/12-VERIFICATION.md`        | new      | Standard phase verification report             | Lets the milestone audit consume Phase 12 like any other closeout   |
| `.planning/phases/08-dom-translation-engine-integration/08-VERIFICATION.md` | existing | DOM engine code-level verification baseline    | Confirms the implementation contract already exists                 |
| `.planning/phases/10-diagnostics-and-verification/10-VALIDATION.md`         | existing | Existing verification sampling contract        | Shows the same baseline commands and the manual real-page scenarios |

### Supporting

| Artifact / Module                                                                   | Purpose                                           | When to Use                                               |
| ----------------------------------------------------------------------------------- | ------------------------------------------------- | --------------------------------------------------------- |
| `apps/extension/src/lib/translation/dom/domtranslator-engine.ts`                    | Real-page dynamic DOM/restore behavior            | Inspect if UAT reveals incremental-translation bugs       |
| `apps/extension/src/lib/messaging/content-handlers.ts`                              | Content-side session ownership and restore path   | Inspect if restore behavior leaves stale translated state |
| `apps/extension/src/lib/messaging/tab-language-runtime.ts`                          | Runtime-side restore/native handoff               | Inspect if native/fallback transitions misbehave          |
| `apps/extension/src/lib/runtime/session-state.ts`                                   | Truthful session state and route trace continuity | Inspect if diagnostics do not reflect restore lifecycle   |
| `apps/extension/src/lib/shared/page-debug-panel.ts`                                 | Page diagnostics evidence surface                 | Use while observing real-page behavior                    |
| `apps/extension/src/entrypoints/page-language.content/ui/DebugPanelLauncher.svelte` | User-facing closeout surface for route trace      | Use if visual diagnostics need to be confirmed            |

</standard_stack>

<codebase_findings>

## Current Code Findings

### The remaining gap is verification-scoped, not implementation-scoped

Phase 8 and Phase 10 verification already claim the DOM engine and diagnostics machinery exist. The remaining milestone gap is that those capabilities have not yet been explicitly closed on a real page through a dedicated artifact.

### Phase 10 already names the two exact tests to close

[10-VERIFICATION.md](/Users/zhangxueai/Projects/idea/translate/.planning/phases/10-diagnostics-and-verification/10-VERIFICATION.md) lists:

- `dynamic DOM updates on a real page`
- `restore-original flow on a real page`

Phase 12 should close those exact items rather than broadening into a second round of generic DOM UAT.

### The requirement mapping should move from residual to complete

[REQUIREMENTS.md](/Users/zhangxueai/Projects/idea/translate/.planning/REQUIREMENTS.md) currently leaves `OBS-02` assigned to `Phase 12 | Pending`. The closeout is only complete once that row moves to complete and the requirement checkbox is checked.

### Diagnostics should be used as evidence, not just as product polish

The route trace and debug panel introduced in Phase 10 create a stable way to observe whether new DOM nodes were translated incrementally and whether restore completed cleanly. Phase 12 should use those surfaces as part of the evidence trail.

</codebase_findings>

<architecture_patterns>

## Recommended Patterns

### Pattern 1: Use a dedicated closeout UAT artifact

Create [12-UAT.md](/Users/zhangxueai/Projects/idea/translate/.planning/phases/12-real-page-dom-flow-closeout) specifically for the two remaining real-page DOM flows.

Why this fits: the milestone audit currently says those flows are open because they have not been closed through a dedicated artifact.

### Pattern 2: Keep automated verification as a baseline, not as a substitute

Use `vp run extension#check`, `vp run extension#test`, and `vp run extension#build` before or after any fixes, but do not pretend those replace the real-page checks.

Why this fits: the milestone gap is explicitly about real-page behavior.

### Pattern 3: Update the earlier residual source after closeout

Once the two real-page checks pass, update [10-VERIFICATION.md](/Users/zhangxueai/Projects/idea/translate/.planning/phases/10-diagnostics-and-verification/10-VERIFICATION.md) so it no longer presents those flows as open residual work.

Why this fits: the milestone audit currently reads that residual section as open evidence.

### Anti-Patterns to Avoid

- Marking `OBS-02` complete before the real-page UAT artifact exists.
- Treating a synthetic/local-only DOM fixture as equivalent to a real page with late-added content.
- Broadening Phase 12 into a new product phase instead of keeping it tied to the two named gaps.

</architecture_patterns>

<dont_hand_roll>

## Don't Hand-Roll

| Problem                      | Don't Build                      | Use Instead                                                     | Why                                                         |
| ---------------------------- | -------------------------------- | --------------------------------------------------------------- | ----------------------------------------------------------- |
| Milestone-close DOM evidence | A note inside `STATE.md`         | A dedicated `12-UAT.md` artifact                                | Keeps real-page verification discoverable and auditable     |
| Closeout verification        | An ad hoc milestone-only summary | Standard `12-VERIFICATION.md`                                   | Preserves the per-phase verification chain                  |
| DOM regression confirmation  | Manual-only confidence           | Existing `check` / `test` / `build` commands plus real-page UAT | Balances regression safety with the actual missing evidence |

</dont_hand_roll>

<validation_architecture>

## Validation Architecture

Phase 12 needs both automated baseline verification and human real-page closeout:

- **Quick feedback:** `vp run extension#check`
- **Focused regression seam:** `vp run extension#test`
- **Wave-close verification:** `vp run extension#build`
- **Milestone-close human verification:** real-page dynamic DOM and restore-original checks recorded in `12-UAT.md`

Validation should be sampled across two execution tasks:

1. **Baseline + artifact-prep task**
   - Re-run `vp run extension#check`
   - Re-run `vp run extension#test`
   - Re-run `vp run extension#build`
   - Create the dedicated Phase 12 UAT artifact with the exact two remaining closeout scenarios
2. **Real-page closeout task**
   - Execute the two real-page checks
   - If a bug appears, patch it, then rerun the automated baseline
   - Update `10-VERIFICATION.md`, `REQUIREMENTS.md`, and Phase 12 verification metadata after the UAT evidence is complete

Manual verification is mandatory for this phase. The automation only protects against regressions around the existing runtime contracts.

</validation_architecture>

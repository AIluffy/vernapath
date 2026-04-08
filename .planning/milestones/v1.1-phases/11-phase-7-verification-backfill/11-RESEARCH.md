# Phase 11: Phase 7 Verification Backfill - Research

**Researched:** 2026-04-08
**Domain:** backfilling standard verification artifacts for the already-implemented Phase 7 `anylang` integration so milestone audit can consume it without special cases
**Confidence:** HIGH

<user_constraints>

## User Constraints (from ROADMAP + milestone audit)

### Locked Decisions

- Phase 11 exists to close a verification-chain gap, not to re-implement `anylang` integration from scratch.
- The required outcome is a standard Phase 7 verification artifact that the milestone audit can consume through the normal per-phase verification path.
- Phase 7 already has completed implementation summaries and a completed [07-UAT.md](/Users/zhangxueai/Projects/idea/translate/.planning/phases/07-anylang-adapter-integration/07-UAT.md); Phase 11 should reuse that evidence rather than duplicating human testing.
- Phase 7 requirements to close are `TRN-01`, `TRN-02`, and `TRN-03`.
- The missing standard artifact is [07-VERIFICATION.md](/Users/zhangxueai/Projects/idea/translate/.planning/phases/07-anylang-adapter-integration).
- The validation chain should also stop being draft-only; [07-VALIDATION.md](/Users/zhangxueai/Projects/idea/translate/.planning/phases/07-anylang-adapter-integration/07-VALIDATION.md) must become a truthful sign-off artifact instead of staying `nyquist_compliant: false`.
- This phase should prefer evidence-first documentation, rerunning `vp run extension#check` and `vp run extension#build` on the current branch to confirm that the integrated state still matches the original Phase 7 claims.
- Phase 11 should restore the milestone traceability for `TRN-01`, `TRN-02`, and `TRN-03` after the verification backfill is complete.

### the agent's Discretion

- Exact wording and table structure of the verification report, as long as it matches the style of existing phase verification docs and cites concrete evidence.
- Exact split between validation-signoff updates and verification-report writing, as long as the final artifact chain is complete and audit-ready.

### Deferred Ideas (OUT OF SCOPE)

- Re-auditing the whole milestone belongs after both Phase 11 and Phase 12 complete.
- Real-page DOM and restore-original flow closeout belongs to Phase 12, not Phase 11.
- Adding new `anylang` providers or changing remote-provider policy is out of scope.

</user_constraints>

<research_summary>

## Summary

Phase 11 should be treated as **artifact backfill plus traceability restoration**, not as a code feature phase.

The milestone audit already proved the implementation itself is largely in place:

- [07-01-SUMMARY.md](/Users/zhangxueai/Projects/idea/translate/.planning/phases/07-anylang-adapter-integration/07-01-SUMMARY.md) and [07-02-SUMMARY.md](/Users/zhangxueai/Projects/idea/translate/.planning/phases/07-anylang-adapter-integration/07-02-SUMMARY.md) both claim the `TRN-*` requirements as completed.
- [07-UAT.md](/Users/zhangxueai/Projects/idea/translate/.planning/phases/07-anylang-adapter-integration/07-UAT.md) is complete with 5/5 passes, covering transport-aware diagnostics, local-first ordering, ChatGPT gateway posture, scheduler-backed batching, and provider-variant cache isolation.
- The missing link is that Phase 7 never received a standard verification report, and its validation file remains a draft.

That means the cleanest Phase 11 cut is a single execution plan with two sequential tasks:

1. **Finalize Phase 7 validation sign-off**
   Convert [07-VALIDATION.md](/Users/zhangxueai/Projects/idea/translate/.planning/phases/07-anylang-adapter-integration/07-VALIDATION.md) from draft to truthful sign-off using the already completed UAT plus fresh `vp run extension#check` and `vp run extension#build` on the current branch.
2. **Author the missing standard verification report and restore requirement traceability**
   Create [07-VERIFICATION.md](/Users/zhangxueai/Projects/idea/translate/.planning/phases/07-anylang-adapter-integration) in the same style as Phases 06/08/09/10, then mark `TRN-01`, `TRN-02`, and `TRN-03` complete again in [REQUIREMENTS.md](/Users/zhangxueai/Projects/idea/translate/.planning/REQUIREMENTS.md).

This phase should avoid an anti-pattern that the audit implicitly warned about: fabricating a verification report from memory. The report needs to anchor itself in three source classes:

- implementation evidence from Phase 7 summaries and affected code paths
- human behavior evidence from the completed 07 UAT
- current branch health from `vp run extension#check` and `vp run extension#build`

**Primary recommendation:** make Phase 11 a one-plan documentation-and-verification backfill phase that closes the `TRN-*` requirements through a truthful verification chain, then hand off to Phase 12 for the remaining real-page DOM flows.

</research_summary>

<standard_stack>

## Standard Stack

### Core

| Artifact / Module                                                           | State          | Purpose                                  | Why Standard                                                           |
| --------------------------------------------------------------------------- | -------------- | ---------------------------------------- | ---------------------------------------------------------------------- |
| `.planning/phases/07-anylang-adapter-integration/07-01-SUMMARY.md`          | existing       | Plan 1 implementation evidence           | Canonical summary for transport-aware adapter foundation               |
| `.planning/phases/07-anylang-adapter-integration/07-02-SUMMARY.md`          | existing       | Plan 2 implementation evidence           | Canonical summary for curated providers, batching, and cache isolation |
| `.planning/phases/07-anylang-adapter-integration/07-UAT.md`                 | existing       | Human verification evidence              | Already closes all user-facing Phase 7 checkpoints                     |
| `.planning/phases/07-anylang-adapter-integration/07-VALIDATION.md`          | existing draft | Validation strategy and Nyquist evidence | Must be promoted from draft to truthful sign-off                       |
| `.planning/phases/06-provider-runtime-foundation/06-VERIFICATION.md`        | existing       | Verification style reference             | Baseline structure for phase verification docs                         |
| `.planning/phases/08-dom-translation-engine-integration/08-VERIFICATION.md` | existing       | Verification style reference             | Shows goal-backward verification format                                |
| `.planning/phases/09-provider-ux-security-and-policy/09-VERIFICATION.md`    | existing       | Verification style reference             | Shows registry/provider-policy evidence style                          |
| `.planning/phases/10-diagnostics-and-verification/10-VERIFICATION.md`       | existing       | Verification style reference             | Shows milestone-close residual verification wording                    |

### Supporting

| Artifact / Module                                           | Purpose                                             | When to Use                                               |
| ----------------------------------------------------------- | --------------------------------------------------- | --------------------------------------------------------- |
| `.planning/v1.1-MILESTONE-AUDIT.md`                         | Source of the exact audit gap to close              | Use to keep Phase 11 scoped to the verification-chain gap |
| `.planning/REQUIREMENTS.md`                                 | Requirement checkbox + traceability source of truth | Restore `TRN-01/02/03` to complete after backfill         |
| `.planning/STATE.md`                                        | Current milestone focus and open todo state         | Update once Phase 11 is planned/executed                  |
| `apps/extension/src/lib/translation/router.ts`              | Transport-aware routing evidence                    | Cite in verification for `TRN-02`                         |
| `apps/extension/src/lib/translation/pipeline.ts`            | Batch/offscreen execution evidence                  | Cite in verification for `TRN-03`                         |
| `apps/extension/src/lib/translation/cache.ts`               | Provider-variant cache identity evidence            | Cite in verification for `TRN-03`                         |
| `apps/extension/src/lib/translation/providers/anylang/*.ts` | Curated provider registration evidence              | Cite in verification for `TRN-01`                         |

</standard_stack>

<codebase_findings>

## Current Code Findings

### Phase 7 already has implementation and UAT closure

The summaries and UAT together already cover the substantive claims behind `TRN-01`, `TRN-02`, and `TRN-03`. This phase does not need to rediscover feature behavior; it needs to normalize that evidence into the standard GSD verification path.

### The validation file exists but is still only a strategy artifact

[07-VALIDATION.md](/Users/zhangxueai/Projects/idea/translate/.planning/phases/07-anylang-adapter-integration/07-VALIDATION.md) still says:

- `status: draft`
- `nyquist_compliant: false`
- `wave_0_complete: false`

It already contains a good per-task verification map and manual-only verification checklist, so Phase 11 should update it rather than replace it wholesale.

### The milestone audit gap is documentary, not architectural

The audit gap is not “Phase 7 broken.” It is “Phase 7 missing standard verification artifact.” That means the phase should avoid risky source-code refactors unless the fresh check/build reruns expose actual regressions.

### Requirements traceability was intentionally rolled back

[REQUIREMENTS.md](/Users/zhangxueai/Projects/idea/translate/.planning/REQUIREMENTS.md) currently marks:

- `TRN-01` -> Phase 11 / Pending
- `TRN-02` -> Phase 11 / Pending
- `TRN-03` -> Phase 11 / Pending

That rollback should be reversed only after the missing verification artifact is actually written and the current branch re-verifies cleanly.

</codebase_findings>

<architecture_patterns>

## Recommended Patterns

### Pattern 1: Treat UAT as inherited evidence, not duplicated work

Reuse the completed Phase 7 UAT in both the validation sign-off and the verification report.

Why this fits: it closes the missing artifact chain without re-running already-passed user checks.

### Pattern 2: Make verification reports evidence-dense and comparison-light

The new [07-VERIFICATION.md](/Users/zhangxueai/Projects/idea/translate/.planning/phases/07-anylang-adapter-integration) should match the existing phase verification style:

- goal achievement truths
- required artifacts
- requirements coverage table
- human verification or UAT evidence
- gaps summary

Why this fits: milestone audit consumes these reports uniformly.

### Pattern 3: Update validation sign-off before restoring requirement completion

First convert [07-VALIDATION.md](/Users/zhangxueai/Projects/idea/translate/.planning/phases/07-anylang-adapter-integration/07-VALIDATION.md) into a truthful sign-off artifact, then write the verification report, then restore `TRN-*` rows in [REQUIREMENTS.md](/Users/zhangxueai/Projects/idea/translate/.planning/REQUIREMENTS.md).

Why this fits: it keeps the evidence chain ordered and auditable.

### Anti-Patterns to Avoid

- Writing `07-VERIFICATION.md` without rerunning `vp run extension#check` and `vp run extension#build` on the current branch.
- Marking `TRN-*` complete again before the verification artifact exists.
- Reopening Phase 7 implementation scope unless current commands prove an actual regression.

</architecture_patterns>

<dont_hand_roll>

## Don't Hand-Roll

| Problem                            | Don't Build                   | Use Instead                                                      | Why                                                      |
| ---------------------------------- | ----------------------------- | ---------------------------------------------------------------- | -------------------------------------------------------- |
| Missing Phase 7 verification chain | A bespoke milestone-only note | Standard `07-VERIFICATION.md` in the same format as other phases | Keeps milestone audit uniform                            |
| Validation closure                 | A brand-new validation file   | Existing `07-VALIDATION.md` with truthful sign-off updates       | Preserves the original task-to-requirement map           |
| Human verification evidence        | A second ad hoc checklist     | Completed `07-UAT.md`                                            | Already matches the user-visible behavior Phase 7 needed |

</dont_hand_roll>

<validation_architecture>

## Validation Architecture

Phase 11 can use the existing extension verification commands because it is backfilling evidence for an already-landed implementation:

- **Quick feedback:** `vp run extension#check`
- **Wave-close verification:** `vp run extension#build`

Validation should be sampled across two execution tasks:

1. **Validation sign-off task**
   - Re-run `vp run extension#check`
   - Re-run `vp run extension#build`
   - Update `07-VALIDATION.md` with green status for each task map row and with completed manual verification references from `07-UAT.md`
2. **Verification/report task**
   - Reuse the same command outputs plus the completed UAT and summaries
   - Create `07-VERIFICATION.md`
   - Restore `TRN-*` requirement rows to complete

Manual verification for Phase 11 itself should remain minimal because the behavioral checks already passed in `07-UAT.md`.

</validation_architecture>

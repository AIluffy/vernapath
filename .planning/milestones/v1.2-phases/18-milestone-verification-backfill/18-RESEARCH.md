# Phase 18: Milestone Verification Backfill - Research

**Researched:** 2026-04-13
**Domain:** milestone verification backfill and requirements reconciliation for the translation runtime
**Confidence:** HIGH

<user_constraints>

## User Constraints (from CONTEXT.md)

### Locked Decisions

- **D-01:** Phase 18 should use full phase-level verification reports for the missing phases rather than lightweight notes or milestone-only addenda.
- **D-02:** Later passing phases may be cited as supporting confirmation, but they do not replace direct verification artifacts for the missing phases.
- **D-03:** New evidence should use explicit proof tables with requirement, status, evidence, and remaining-gap fields rather than narrative-only summaries.
- **D-04:** If proof remains indirect, the requirement should stay partial until the new backfill artifact makes it explicit.

### Claude's Discretion

- Exact file naming, table layout, and verification-report structure for the Phase 13 and Phase 15 backfill artifacts as long as they are full phase-level verification reports.
- Exact wording used in `REQUIREMENTS.md` and audit reconciliation notes when moving requirement rows back to complete.
- Whether Phase 18 creates additional supporting notes or helper references, as long as the final proof source remains the new per-phase verification artifacts.

### Deferred Ideas (OUT OF SCOPE)

- Live endpoint UAT for Ollama, Browser AI WebLLM, Gateway, and LM Studio belongs to Phase 19, not Phase 18.
  </user_constraints>

<phase_requirements>

## Phase Requirements

| ID       | Description                                                                                                                                                                           | Research Support                                                                                                                                                                                                                                     |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| TRANS-01 | User-triggered fallback translation uses one project-owned translation contract regardless of whether the underlying provider is Ollama, Browser AI WebLLM, AI Gateway, or LM Studio. | Phase 13 already established the shared dispatcher-backed contract; Phase 18 should convert that summary evidence into a dedicated Phase 13 verification report and then mirror the result into `REQUIREMENTS.md`.                                   |
| TRANS-02 | The unified translation contract supports both single-text and batch translation without changing page fallback and restore behavior.                                                 | Phase 13 summaries and Phase 16 downstream verification already show single/batch contract continuity; Phase 18 should surface that directly in a Phase 13 verification artifact with explicit proof tables.                                         |
| CONF-03  | Existing `Native First`, remote opt-in, and transport policy guardrails continue to apply after the migration.                                                                        | Phase 13 routing and policy truthfulness evidence plus Phase 17 diagnostics verification provide the supporting chain; Phase 18 should make the guardrail conclusion explicit in a Phase 13 verification artifact and clear the stale unchecked row. |

</phase_requirements>

## Summary

Phase 18 is an evidence backfill phase, not an implementation phase. The planning target is to turn already-shipped Phase 13 and Phase 15 work into explicit phase-level verification artifacts so the milestone audit can stop inferring completion from summaries alone. The audit currently flags Phase 13 and Phase 15 as missing verification reports, and it also leaves `TRANS-01`, `TRANS-02`, and `CONF-03` in a stale pending state even though the implementation trail already exists in summaries and later verification artifacts.

The correct plan is to create one real `VERIFICATION.md` for Phase 13 and one for Phase 15, then reconcile `REQUIREMENTS.md` so the traceability table matches the new evidence. Later Phase 16 and Phase 17 artifacts should be treated as supporting confirmation only. Phase 18 should not try to close the remaining live provider endpoint UAT gap for Ollama, WebLLM, Gateway, or LM Studio; that remains a Phase 19 boundary.

**Primary recommendation:** backfill Phase 13 and Phase 15 with explicit per-phase verification reports, then update `REQUIREMENTS.md` so `TRANS-01`, `TRANS-02`, and `CONF-03` are marked complete only after the new phase reports state that conclusion directly.

## Standard Stack

### Core

| Artifact / Tool                      | Version    | Purpose                                                      | Why Standard                                                                                                                |
| ------------------------------------ | ---------- | ------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------- |
| `.planning/phases/*/VERIFICATION.md` | repo-local | Canonical phase-level verification evidence                  | This is the existing milestone-close artifact shape and the only acceptable replacement for summary-only completion claims. |
| `.planning/REQUIREMENTS.md`          | repo-local | Milestone traceability and completion state                  | This is the source of truth the audit reads for requirement completion.                                                     |
| `.planning/v1.2-MILESTONE-AUDIT.md`  | repo-local | Gap source and archive-readiness target                      | This file defines the current partial states that Phase 18 must eliminate.                                                  |
| `git`                                | existing   | Record the evidence update as a reviewable change            | The backfill is only useful if the docs and traceability updates are committed together.                                    |
| `vp`                                 | existing   | Optional validation gate for the milestone after doc updates | The repo standard toolchain remains the final health check even when the phase itself is documentation-heavy.               |

### Supporting

| Artifact / Tool                                                                 | Version    | Purpose                                         | When to Use                                                                             |
| ------------------------------------------------------------------------------- | ---------- | ----------------------------------------------- | --------------------------------------------------------------------------------------- |
| `.planning/phases/13-unified-ai-sdk-contract-foundation/13-01-SUMMARY.md`       | repo-local | Dispatcher and contract foundation evidence     | Use as the source material for the Phase 13 verification report.                        |
| `.planning/phases/13-unified-ai-sdk-contract-foundation/13-02-SUMMARY.md`       | repo-local | Routing truthfulness and guardrail evidence     | Use to make `TRANS-01`, `TRANS-02`, and `CONF-03` explicit.                             |
| `.planning/phases/15-gateway-and-lm-studio-provider-expansion/15-01-SUMMARY.md` | repo-local | Provider adapter and settings evidence          | Use as the source material for the Phase 15 verification report.                        |
| `.planning/phases/15-gateway-and-lm-studio-provider-expansion/15-02-SUMMARY.md` | repo-local | Routing and UI integration evidence             | Use to prove the provider expansion is fully wired.                                     |
| `.planning/phases/16-anylang-bridge-and-routing-migration/16-VERIFICATION.md`   | repo-local | Downstream confirmation of the unified contract | Use only as supporting confirmation, not as the primary proof for Phase 13.             |
| `.planning/phases/17-diagnostics-and-verification-closeout/17-VERIFICATION.md`  | repo-local | Downstream closeout and validation proof        | Use only as supporting confirmation for the guardrail and traceability story.           |
| `.planning/phases/17-diagnostics-and-verification-closeout/17-HUMAN-UAT.md`     | repo-local | Human UAT shape reference                       | Use as a pattern reference only; Phase 18 should not absorb live provider endpoint UAT. |

### Alternatives Considered

| Instead of                                                          | Could Use                                    | Tradeoff                                                                                                      |
| ------------------------------------------------------------------- | -------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Per-phase verification reports                                      | One combined milestone backfill note         | Easier to write, but it would repeat the current audit weakness and leave the missing phases under-specified. |
| Direct requirement updates from summaries                           | Leave `REQUIREMENTS.md` stale until archival | Preserves historical caution, but the milestone audit would continue to flag false partials.                  |
| Treating Phase 16/17 verification as the primary proof for Phase 13 | Use later phases as the only evidence source | Violates the explicit decision that supporting confirmation does not replace direct verification artifacts.   |

**Installation:**

No new packages are required. This phase is a documentation and traceability backfill, so the planning surface is the existing `.planning/` artifact set rather than a new runtime dependency.

## Architecture Patterns

### Recommended Project Structure

```text
.planning/
├── REQUIREMENTS.md                     # milestone traceability and completion state
├── v1.2-MILESTONE-AUDIT.md            # audit gaps and archive readiness signal
└── phases/
    ├── 13-unified-ai-sdk-contract-foundation/
    │   ├── 13-01-SUMMARY.md
    │   ├── 13-02-SUMMARY.md
    │   └── 13-VERIFICATION.md          # new backfill artifact
    └── 15-gateway-and-lm-studio-provider-expansion/
        ├── 15-01-SUMMARY.md
        ├── 15-02-SUMMARY.md
        └── 15-VERIFICATION.md          # new backfill artifact
```

### Pattern 1: Direct Evidence Backfill

**What:** Convert a phase’s shipped summaries and downstream confirmations into a phase-level verification report with explicit requirement, status, evidence, and remaining-gap tables.
**When to use:** When the phase already shipped but the milestone lacks a proper verification artifact.
**Example:**

```markdown
### Requirements Coverage

| Requirement | Status    | Evidence                                                                 | Remaining Gap |
| ----------- | --------- | ------------------------------------------------------------------------ | ------------- |
| TRANS-01    | SATISFIED | Phase 13 dispatcher contract plus Phase 16 downstream confirmation       | None          |
| TRANS-02    | SATISFIED | Phase 13 single/batch contract evidence plus later pipeline verification | None          |
| CONF-03     | SATISFIED | Phase 13 route truthfulness and Phase 17 diagnostics closeout            | None          |
```

### Pattern 2: Supporting Confirmation, Not Replacement

**What:** Let later verification reports confirm the earlier architecture, but keep the earlier phase’s own verification report as the primary proof.
**When to use:** When a later phase depends on the earlier seam and proves it works in practice.
**Example:**

```markdown
### Key Link Verification

| From                         | To                      | Via                     | Status | Details                       |
| ---------------------------- | ----------------------- | ----------------------- | ------ | ----------------------------- |
| Phase 13 dispatcher contract | Phase 16 anylang bridge | pinned provider context | WIRED  | Later-phase confirmation only |
```

### Anti-Patterns to Avoid

- **Summary-only closure:** a plan summary is not a verification artifact and does not satisfy milestone audit requirements.
- **Combined mega-backfill note:** one milestone note for multiple missing phases hides phase-specific evidence and weakens traceability.
- **Optimistic requirement completion:** do not mark `TRANS-01`, `TRANS-02`, or `CONF-03` complete until the new verification artifact says so directly.
- **Scope drift into Phase 19:** do not fold live Ollama, WebLLM, Gateway, or LM Studio endpoint UAT into Phase 18.

## Don’t Hand-Roll

| Problem                       | Don’t Build                                            | Use Instead                                                          | Why                                                               |
| ----------------------------- | ------------------------------------------------------ | -------------------------------------------------------------------- | ----------------------------------------------------------------- |
| Phase verification closure    | A narrative-only milestone note                        | A real per-phase `VERIFICATION.md`                                   | The audit needs a structured proof table, not prose inference.    |
| Requirement reconciliation    | A second source of truth for completion state          | `REQUIREMENTS.md` row updates tied to explicit verification evidence | Duplicate truth sources create stale rows and future audit drift. |
| Later-phase retroactive proof | A replacement for the missing phase’s own verification | Supporting confirmation inside the new backfill report               | The project explicitly requires direct phase-level evidence.      |

**Key insight:** milestone closure in this repo depends on structured, phase-local proof. The planning work is mostly evidence curation and traceability repair, not new runtime verification.

## Runtime State Inventory

This section is omitted because Phase 18 is not a rename/refactor/migration of runtime state. The work is documentation backfill and requirement reconciliation only.

## Common Pitfalls

### Pitfall 1: Treating summaries as verification

**What goes wrong:** The phase looks complete in narrative terms, but the milestone audit still flags missing verification artifacts.
**Why it happens:** Plan summaries describe execution, not closure criteria.
**How to avoid:** Put the closure claim in a phase-level `VERIFICATION.md` and tie each claim to explicit evidence rows.
**Warning signs:** `REQUIREMENTS.md` still has unchecked rows even though later phases depend on the work.

### Pitfall 2: Collapsing multiple missing phases into one report

**What goes wrong:** The phase-specific proof becomes too coarse for the audit to trust.
**Why it happens:** It is faster to write one note than two verification reports.
**How to avoid:** Generate one verification artifact for Phase 13 and one for Phase 15.
**Warning signs:** A single doc mentions both phases without a phase-local requirements coverage table.

### Pitfall 3: Over-closing live provider proof

**What goes wrong:** Phase 18 accidentally claims success on Ollama/WebLLM/Gateway/LM Studio runtime UAT that belongs to Phase 19.
**Why it happens:** The audit gap list mixes documentation gaps with live endpoint gaps.
**How to avoid:** Keep Phase 18 limited to documentary and automated evidence closure.
**Warning signs:** Any proposed backfill task includes a live endpoint run or browser/server manual UAT.

## Code Examples

Verified patterns from local project sources:

### Per-phase verification report shape

```markdown
## Goal Achievement

| #   | Truth                              | Status   | Evidence                 |
| --- | ---------------------------------- | -------- | ------------------------ |
| 1   | Requirement or architectural truth | VERIFIED | Concrete file references |

## Requirements Coverage

| Requirement | Source Plan | Description                           | Status    | Evidence                             |
| ----------- | ----------- | ------------------------------------- | --------- | ------------------------------------ |
| TRANS-01    | 13-02       | Unified contract is provider-agnostic | SATISFIED | Summary plus downstream confirmation |
```

### Requirement reconciliation row

```markdown
| TRANS-01 | Phase 13 | Complete |
| TRANS-02 | Phase 13 | Complete |
| CONF-03 | Phase 13 | Complete |
```

## State of the Art

| Old Approach                                       | Current Approach                                          | When Changed      | Impact                                                                       |
| -------------------------------------------------- | --------------------------------------------------------- | ----------------- | ---------------------------------------------------------------------------- |
| Summary-only phase closure                         | Per-phase `VERIFICATION.md` with explicit proof tables    | Phase 18 backfill | Audit can verify completion directly.                                        |
| Milestone note pretending to cover multiple phases | One verification report per missing phase                 | Phase 18 backfill | Traceability becomes phase-specific again.                                   |
| Stale unchecked requirement rows                   | Requirement status matches explicit verification evidence | Phase 18 backfill | Audit no longer sees fake partials for `TRANS-01`, `TRANS-02`, or `CONF-03`. |
| Later-phase success as primary proof               | Later-phase success as supporting confirmation only       | Phase 18 decision | Earlier phase ownership stays explicit.                                      |

**Deprecated/outdated:**

- Combined milestone-only addenda for missing phase verification: they are too weak for archive readiness.
- Implicit requirement completion inferred from later phases: this leaves the audit unable to distinguish support from proof.

## Open Questions

1. **Should Phase 18 add a short audit note after updating `REQUIREMENTS.md`?**
   - What we know: the requirement table must match the new verification evidence.
   - What’s unclear: whether the planner wants a separate reconciliation note or just the row updates.
   - Recommendation: prefer row updates unless the audit needs a short changelog sentence for reviewer clarity.

2. **Should the Phase 13 and Phase 15 verification reports mention Phase 14’s remaining human-needed status?**
   - What we know: Phase 14 still has live Ollama and WebLLM verification gaps.
   - What’s unclear: how prominently the backfill reports should call those out while staying inside scope.
   - Recommendation: mention them only as adjacent milestone context, not as proof blockers for Phase 13 or Phase 15.

3. **How explicit should the Phase 13 report be about `CONF-03`?**
   - What we know: routing truthfulness, transport policy, and diagnostics evidence already exists downstream.
   - What’s unclear: the exact phrasing needed to make the guardrail conclusion unambiguous.
   - Recommendation: state the guardrail conclusion directly in the report’s requirements coverage table.

## Environment Availability

> Skip this section because Phase 18 has no external runtime or service dependency. The work is local documentation and traceability editing only.

## Validation Architecture

### Test Framework

| Property           | Value                                                                                                         |
| ------------------ | ------------------------------------------------------------------------------------------------------------- | -------- | ------- | -------- | ------------------------------------------------------------------------------------------------------- |
| Framework          | Markdown verification contract backed by the existing repo validation flow (`vite-plus/test` on Vitest 4.1.1) |
| Config file        | none explicit for this phase; docs live under `.planning/`                                                    |
| Quick run command  | `rg -n "TRANS-01                                                                                              | TRANS-02 | CONF-03 | Phase 13 | Phase 15" .planning/REQUIREMENTS.md .planning/phases/18-milestone-verification-backfill/18-RESEARCH.md` |
| Full suite command | `vp run extension#test && vp run extension#check && vp run extension#build`                                   |

### Phase Requirements → Test Map

| Req ID   | Behavior                                                                                                         | Test Type             | Automated Command | File Exists?                                                                                                           |
| -------- | ---------------------------------------------------------------------------------------------------------------- | --------------------- | ----------------- | ---------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- | --------- |
| TRANS-01 | Phase 13 verification report states the unified contract explicitly and `REQUIREMENTS.md` marks the row complete | document verification | `rg -n "TRANS-01  | unified contract" .planning/REQUIREMENTS.md .planning/phases/13-unified-ai-sdk-contract-foundation/13-VERIFICATION.md` | ❌ Wave 0                                                                                                              |
| TRANS-02 | Phase 13 verification report states single-text and batch contract coverage explicitly                           | document verification | `rg -n "TRANS-02  | single-text                                                                                                            | batch" .planning/REQUIREMENTS.md .planning/phases/13-unified-ai-sdk-contract-foundation/13-VERIFICATION.md`            | ❌ Wave 0 |
| CONF-03  | Phase 13 verification report states `Native First` and transport policy guardrails explicitly                    | document verification | `rg -n "CONF-03   | Native First                                                                                                           | transport policy" .planning/REQUIREMENTS.md .planning/phases/13-unified-ai-sdk-contract-foundation/13-VERIFICATION.md` | ❌ Wave 0 |

### Sampling Rate

- **Per task commit:** `rg -n "TRANS-01|TRANS-02|CONF-03" .planning/REQUIREMENTS.md`
- **Per wave merge:** verify the new Phase 13 and Phase 15 `VERIFICATION.md` files plus the `REQUIREMENTS.md` row updates in one diff review
- **Phase gate:** keep the milestone’s existing `vp run extension#test && vp run extension#check && vp run extension#build` gate green before archive review

### Wave 0 Gaps

- [ ] `.planning/phases/13-unified-ai-sdk-contract-foundation/13-VERIFICATION.md` — required to convert Phase 13 summary evidence into direct verification
- [ ] `.planning/phases/15-gateway-and-lm-studio-provider-expansion/15-VERIFICATION.md` — required to convert Phase 15 summary evidence into direct verification
- [ ] `.planning/REQUIREMENTS.md` — requires row updates once the new verification evidence exists and is explicit

## Sources

### Primary (HIGH confidence)

- `.planning/v1.2-MILESTONE-AUDIT.md` - current gap list, partial requirement states, and archive-readiness rationale
- `.planning/phases/18-milestone-verification-backfill/18-CONTEXT.md` - locked phase decisions and out-of-scope boundary
- `.planning/REQUIREMENTS.md` - current requirement traceability and pending rows for `TRANS-01`, `TRANS-02`, and `CONF-03`
- `.planning/STATE.md` - milestone state and current focus
- `.planning/PROJECT.md` - product boundary, current milestone framing, and constraints
- `.planning/phases/13-unified-ai-sdk-contract-foundation/13-01-SUMMARY.md` - unified dispatcher and contract foundation evidence
- `.planning/phases/13-unified-ai-sdk-contract-foundation/13-02-SUMMARY.md` - routing truthfulness and guardrail evidence
- `.planning/phases/15-gateway-and-lm-studio-provider-expansion/15-01-SUMMARY.md` - provider adapter and settings evidence
- `.planning/phases/15-gateway-and-lm-studio-provider-expansion/15-02-SUMMARY.md` - routing and UI integration evidence
- `.planning/phases/16-anylang-bridge-and-routing-migration/16-VERIFICATION.md` - downstream confirmation of the unified contract
- `.planning/phases/17-diagnostics-and-verification-closeout/17-VERIFICATION.md` - downstream diagnostics and closeout confirmation
- `.planning/phases/14-local-and-browser-provider-migration/14-VERIFICATION.md` - shape reference for human-needed verification reporting
- `.planning/phases/17-diagnostics-and-verification-closeout/17-HUMAN-UAT.md` - manual closeout checklist shape reference
- `.planning/phases/17-diagnostics-and-verification-closeout/17-VALIDATION.md` - validation contract reference

### Secondary (MEDIUM confidence)

- None. This phase is grounded entirely in local milestone artifacts and repository state.

### Tertiary (LOW confidence)

- None.

## Metadata

**Confidence breakdown:**

- Standard stack: HIGH - the phase uses the repository’s existing `.planning/` artifact conventions, not a new runtime dependency surface
- Architecture: HIGH - the audit and context files explicitly specify one verification report per missing phase and direct evidence over inference
- Pitfalls: HIGH - the current gap list and traceability table make the failure modes clear

**Research date:** 2026-04-13
**Valid until:** 2026-05-13

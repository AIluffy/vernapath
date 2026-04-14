# Phase 18: Milestone Verification Backfill - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in `18-CONTEXT.md` — this log preserves the alternatives considered.

**Date:** 2026-04-13
**Phase:** 18-Milestone Verification Backfill
**Areas discussed:** Backfill evidence standard, Requirement reconciliation policy, Missing verification artifact strategy, Human-proof boundary

---

## Backfill evidence standard

| Option                  | Description                                                                                 | Selected |
| ----------------------- | ------------------------------------------------------------------------------------------- | -------- |
| Full phase verification | Create full phase-level verification reports with explicit requirement and evidence tables. | Yes      |
| Milestone addendum only | Use a short milestone-level note to justify existing summaries.                             | No       |
| Minimal audit notes     | Add only terse notes in the milestone audit.                                                | No       |

**User choice:** Use full phase-level verification reports.

| Option                         | Description                                                                                                    | Selected |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------- | -------- |
| Supporting downstream evidence | Reuse later passing phases as supporting evidence, but not as a replacement for direct verification artifacts. | Yes      |
| Inheritance-only proof         | Treat later passing phases as sufficient by inheritance.                                                       | No       |
| Re-run everything from scratch | Ignore prior artifacts and start verification evidence over.                                                   | No       |

**User choice:** Later phases may support, but not replace, direct verification.

| Option                | Description                                                 | Selected |
| --------------------- | ----------------------------------------------------------- | -------- |
| Explicit proof tables | Use concrete requirement, status, evidence, and gap tables. | Yes      |
| Narrative-first       | Lead with narrative explanation and lighter tables.         | No       |
| Terse pass/fail       | Keep evidence minimal.                                      | No       |

**User choice:** Evidence should be table-driven and explicit.

| Option                                 | Description                                                                                               | Selected |
| -------------------------------------- | --------------------------------------------------------------------------------------------------------- | -------- |
| Stay partial until explicit            | Indirect evidence remains partial until the backfill artifact states the requirement conclusion directly. | Yes      |
| Mark satisfied from downstream success | Use later-phase success alone as enough proof.                                                            | No       |
| Mark satisfied from code inspection    | Treat complete-looking code as enough without explicit verification structure.                            | No       |

**User choice:** Indirect proof stays partial until the new report makes it explicit.

## Requirement reconciliation policy

| Option                               | Description                                                                 | Selected |
| ------------------------------------ | --------------------------------------------------------------------------- | -------- |
| Re-check after explicit verification | Only mark requirements complete after Phase 18 artifacts explicitly say so. | Yes      |
| Re-check immediately during planning | Restore complete status now because code exists already.                    | No       |
| Wait until milestone completion only | Leave pending even if Phase 18 verification is clear.                       | No       |

**User choice:** Requirement rows only move back to complete after explicit Phase 18 verification.

| Option                                  | Description                                                                                                       | Selected |
| --------------------------------------- | ----------------------------------------------------------------------------------------------------------------- | -------- |
| Merge evidence, state direct conclusion | Combine summaries and later verification, but require the final report to state the requirement outcome directly. | Yes      |
| Summaries only                          | Use summary evidence alone.                                                                                       | No       |
| Later verification only                 | Ignore summaries and use only later-phase evidence.                                                               | No       |

**User choice:** Merge evidence, but make the final requirement conclusion explicit.

| Option                            | Description                                                               | Selected |
| --------------------------------- | ------------------------------------------------------------------------- | -------- |
| Keep pending if partial           | Do not complete a requirement if the new backfill still finds it partial. | Yes      |
| Complete anyway if close          | Treat small remaining issues as acceptable.                               | No       |
| Move out of milestone immediately | Remove the requirement from the milestone if not fully proven.            | No       |

**User choice:** Partial remains pending.

| Option                          | Description                                            | Selected |
| ------------------------------- | ------------------------------------------------------ | -------- |
| Update REQUIREMENTS in Phase 18 | Change `REQUIREMENTS.md` once the new evidence exists. | Yes      |
| Leave for milestone closeout    | Do not change requirement rows until archive time.     | No       |
| Update audit only               | Change only the audit file.                            | No       |

**User choice:** Phase 18 should update `REQUIREMENTS.md` once the new evidence exists.

## Missing verification artifact strategy

| Option                       | Description                                            | Selected |
| ---------------------------- | ------------------------------------------------------ | -------- |
| Per-phase verification files | Create one proper `VERIFICATION.md` per missing phase. | Yes      |
| Combined Phase 18 report     | Use one shared backfill report for both phases.        | No       |
| Summary attachment notes     | Add lightweight notes to summaries only.               | No       |

**User choice:** One proper verification report per missing phase.

| Option                                            | Description                                                                         | Selected |
| ------------------------------------------------- | ----------------------------------------------------------------------------------- | -------- |
| Direct phase verification plus downstream support | Use later phases as supporting confirmation but verify each earlier phase directly. | Yes      |
| Ignore later phases                               | Only use the earlier phase’s own artifacts.                                         | No       |
| Mostly rely on later phases                       | Treat later success as the main proof.                                              | No       |

**User choice:** Later phases support, but do not replace, direct phase verification.

| Option                             | Description                                                                                            | Selected |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------ | -------- |
| No live provider proof in Phase 18 | Phase 15 backfill stops at wiring/settings/routing/UI evidence; live provider UAT remains in Phase 19. | Yes      |
| Fold live proof into Phase 18      | Use Phase 18 to close Gateway/LM Studio live proof too.                                                | No       |
| LM Studio only                     | Add only one provider’s live proof now.                                                                | No       |

**User choice:** Live provider endpoint proof stays out of Phase 18.

| Option                                | Description                                                                        | Selected |
| ------------------------------------- | ---------------------------------------------------------------------------------- | -------- |
| Make contract and guardrails explicit | Phase 13 backfill must directly prove unified contract and guardrail requirements. | Yes      |
| Compile and downstream use are enough | Treat code existence and later use as sufficient.                                  | No       |
| Summary statement is enough           | Trust the summary alone.                                                           | No       |

**User choice:** Phase 13 backfill must make contract and guardrails explicit.

## Human-proof boundary

| Option                                     | Description                                           | Selected |
| ------------------------------------------ | ----------------------------------------------------- | -------- |
| Documentary and automated closure only     | Phase 18 stops before new live provider endpoint UAT. | Yes      |
| Include human verification when convenient | Allow the phase to swallow some live checks.          | No       |
| Fully close milestone in one phase         | Expand Phase 18 to do everything.                     | No       |

**User choice:** Phase 18 stops at documentary and automated evidence closure.

| Option                               | Description                                                             | Selected |
| ------------------------------------ | ----------------------------------------------------------------------- | -------- |
| Record dependency, defer to Phase 19 | If live proof is still needed, note it and leave execution to Phase 19. | Yes      |
| Fold live proof in immediately       | Expand Phase 18 as needed.                                              | No       |
| Complete requirement anyway          | Mark satisfied without the live proof.                                  | No       |

**User choice:** Record remaining live-proof dependencies and defer them.

| Option                       | Description                                                                       | Selected |
| ---------------------------- | --------------------------------------------------------------------------------- | -------- |
| Define/refine UAT shape only | Phase 18 may shape the human-UAT artifact, but not execute live provider closure. | Yes      |
| No UAT artifact changes      | Leave all human-UAT shapes untouched.                                             | No       |
| Create and execute UAT now   | Use Phase 18 to create and complete live provider UAT.                            | No       |

**User choice:** UAT shape may be refined, but execution stays in Phase 19.

| Option                                      | Description                                                                                | Selected |
| ------------------------------------------- | ------------------------------------------------------------------------------------------ | -------- |
| Audit says only live provider proof remains | Phase 18 should leave the milestone archive-ready except for Phase 19 live endpoint proof. | Yes      |
| Audit should pass immediately               | Expect full milestone closure from Phase 18 alone.                                         | No       |
| Keep contract evidence partial              | Stay conservative even after backfill.                                                     | No       |

**User choice:** After Phase 18, only live provider endpoint proof should remain.

---

Summary:

- Phase 18 is an evidence-backfill phase, not a feature phase.
- Missing verification artifacts should be restored per phase, not collapsed into one milestone note.
- `REQUIREMENTS.md` should only be reconciled after the new verification reports make the requirement conclusions explicit.
- Live provider endpoint proof remains a strict Phase 19 responsibility.

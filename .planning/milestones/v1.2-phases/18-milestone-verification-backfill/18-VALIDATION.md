---
phase: 18
slug: milestone-verification-backfill
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-04-13
---

# Phase 18 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property               | Value                                                                                                           |
| ---------------------- | --------------------------------------------------------------------------------------------------------------- | -------- | ------- | -------- | ------------------------------------------------------------------------------------------------------- |
| **Framework**          | Markdown verification contract backed by the existing repo validation flow (`vite-plus/test` on Vitest `4.1.1`) |
| **Config file**        | none explicit for this phase; docs live under `.planning/`                                                      |
| **Quick run command**  | `rg -n "TRANS-01                                                                                                | TRANS-02 | CONF-03 | Phase 13 | Phase 15" .planning/REQUIREMENTS.md .planning/phases/18-milestone-verification-backfill/18-RESEARCH.md` |
| **Full suite command** | `vp run extension#test && vp run extension#check && vp run extension#build`                                     |
| **Estimated runtime**  | ~90 seconds                                                                                                     |

---

## Sampling Rate

- **After every task commit:** Run `rg -n "TRANS-01|TRANS-02|CONF-03" .planning/REQUIREMENTS.md`
- **After every plan wave:** Verify the new Phase 13 and Phase 15 `VERIFICATION.md` files plus the `REQUIREMENTS.md` row updates in one diff review
- **Before `$gsd-verify-work`:** Full suite must be green
- **Max feedback latency:** 90 seconds

---

## Per-Task Verification Map

| Task ID  | Plan | Wave | Requirement                 | Test Type             | Automated Command | File Exists                                                                                                            | Status                                                                                                                 |
| -------- | ---- | ---- | --------------------------- | --------------------- | ----------------- | ---------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- | ----------------- | ----------------------------------------------------------------------------------------------------------------------- | ----- | ---------- |
| 18-01-01 | 01   | 1    | TRANS-01                    | document verification | `rg -n "TRANS-01  | unified contract" .planning/REQUIREMENTS.md .planning/phases/13-unified-ai-sdk-contract-foundation/13-VERIFICATION.md` | ❌ W0                                                                                                                  | ⬜ pending        |
| 18-01-02 | 01   | 1    | TRANS-02                    | document verification | `rg -n "TRANS-02  | single-text                                                                                                            | batch" .planning/REQUIREMENTS.md .planning/phases/13-unified-ai-sdk-contract-foundation/13-VERIFICATION.md`            | ❌ W0             | ⬜ pending                                                                                                              |
| 18-02-01 | 02   | 2    | CONF-03                     | document verification | `rg -n "CONF-03   | Native First                                                                                                           | transport policy" .planning/REQUIREMENTS.md .planning/phases/13-unified-ai-sdk-contract-foundation/13-VERIFICATION.md` | ❌ W0             | ⬜ pending                                                                                                              |
| 18-02-02 | 02   | 2    | TRANS-01, TRANS-02, CONF-03 | document verification | `rg -n "Phase 15  | Gateway                                                                                                                | LM Studio                                                                                                              | provider settings | local-first" .planning/phases/15-gateway-and-lm-studio-provider-expansion/15-VERIFICATION.md .planning/REQUIREMENTS.md` | ❌ W0 | ⬜ pending |

_Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky_

---

## Wave 0 Requirements

- [ ] `.planning/phases/13-unified-ai-sdk-contract-foundation/13-VERIFICATION.md` — required to convert Phase 13 summary evidence into direct verification
- [ ] `.planning/phases/15-gateway-and-lm-studio-provider-expansion/15-VERIFICATION.md` — required to convert Phase 15 summary evidence into direct verification
- [ ] `.planning/REQUIREMENTS.md` — requires row updates once the new verification evidence exists and is explicit

---

## Manual-Only Verifications

All phase behaviors have automated or document-verification coverage. Live provider endpoint UAT is explicitly deferred to Phase 19.

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 90s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending

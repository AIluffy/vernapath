---
phase: 3
slug: structured-inference-integration
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-03-29
---

# Phase 3 — Validation Strategy

> Per-phase validation contract for structured inference and detector integration work.

---

## Test Infrastructure

| Property               | Value                                              |
| ---------------------- | -------------------------------------------------- |
| **Framework**          | `svelte-check` + WXT production build verification |
| **Quick run command**  | `vp run extension#check`                           |
| **Full suite command** | `vp run extension#build`                           |
| **Estimated runtime**  | ~20-90 seconds                                     |

---

## Sampling Rate

- **After every task commit:** Run `vp run extension#check`
- **After every plan wave:** Run `vp run extension#build`
- **Before `$gsd-verify-work`:** Full suite must be green
- **Max feedback latency:** 90 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement       | Test Type                   | Automated Command        | File Exists | Status     |
| ------- | ---- | ---- | ----------------- | --------------------------- | ------------------------ | ----------- | ---------- |
| 3-01-01 | 01   | 1    | INFER-02          | type/integration            | `vp run extension#check` | ✅          | ⬜ pending |
| 3-01-02 | 01   | 1    | INFER-03          | integration                 | `vp run extension#build` | ✅          | ⬜ pending |
| 3-02-01 | 02   | 2    | INFER-01          | type/integration            | `vp run extension#check` | ✅          | ⬜ pending |
| 3-02-02 | 02   | 2    | INFER-01,INFER-02 | integration/manual-assisted | `vp run extension#build` | ✅          | ⬜ pending |

_Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky_

---

## Wave 0 Requirements

- [ ] Existing extension verification commands remain sufficient; no new framework install required
- [ ] `vp run extension#check` and `vp run extension#build` pass before closing the phase

---

## Manual-Only Verifications

| Behavior                                                                            | Requirement | Why Manual                                                          | Test Instructions                                                                                                                                            |
| ----------------------------------------------------------------------------------- | ----------- | ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Structured detector output is normalized correctly when AI output is malformed      | INFER-01    | Requires runtime behavior manipulation or mockable malformed output | Trigger a detector path with malformed or incomplete structured response and confirm heuristic-compatible fallback still drives the final capability result. |
| No chat-style UI or multi-turn state appears after structured inference integration | INFER-03    | Product-surface validation is not fully covered by automated checks | Inspect dashboard/provider interaction flows and confirm no new chat controls or conversational state appear.                                                |

---

## Validation Sign-Off

- [ ] All tasks have automated verify or wave-level verification coverage
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] No watch-mode or long-running commands
- [ ] Feedback latency < 90s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending

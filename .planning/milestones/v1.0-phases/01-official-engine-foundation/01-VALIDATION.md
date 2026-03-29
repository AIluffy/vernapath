---
phase: 1
slug: official-engine-foundation
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-03-28
---

# Phase 1 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property               | Value                                                                   |
| ---------------------- | ----------------------------------------------------------------------- |
| **Framework**          | `svelte-check` + WXT build verification                                 |
| **Config file**        | `apps/extension/tsconfig.json` and extension build config already exist |
| **Quick run command**  | `vp run extension#check`                                                |
| **Full suite command** | `vp run extension#build`                                                |
| **Estimated runtime**  | ~20-90 seconds                                                          |

---

## Sampling Rate

- **After every task commit:** Run `vp run extension#check`
- **After every plan wave:** Run `vp run extension#build`
- **Before `$gsd-verify-work`:** Full suite must be green
- **Max feedback latency:** 90 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement           | Test Type                   | Automated Command        | File Exists | Status     |
| ------- | ---- | ---- | --------------------- | --------------------------- | ------------------------ | ----------- | ---------- |
| 1-01-01 | 01   | 1    | RUNTIME-01            | type/integration            | `vp run extension#check` | ✅          | ⬜ pending |
| 1-01-02 | 01   | 1    | RUNTIME-02            | type/integration            | `vp run extension#build` | ✅          | ⬜ pending |
| 1-02-01 | 02   | 2    | RUNTIME-03            | type/integration            | `vp run extension#check` | ✅          | ⬜ pending |
| 1-02-02 | 02   | 2    | RUNTIME-01,RUNTIME-03 | integration/manual-assisted | `vp run extension#build` | ✅          | ⬜ pending |

_Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky_

---

## Wave 0 Requirements

- [ ] No new framework install required beyond the Phase 1 package addition itself
- [ ] Confirm `vp run extension#check` and `vp run extension#build` both pass before closing the phase

_If none: "Existing infrastructure covers all phase requirements."_

---

## Manual-Only Verifications

| Behavior                                                                                | Requirement | Why Manual                                                           | Test Instructions                                                                                        |
| --------------------------------------------------------------------------------------- | ----------- | -------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Dashboard/provider summary reflects truthful WebLLM lifecycle                           | RUNTIME-01  | UI state visibility is not fully covered by current automated checks | Open extension UI and verify WebLLM status is no longer a fake placeholder-ready state.                  |
| Failed engine initialization reports a real error state without breaking fallback paths | RUNTIME-03  | Requires runtime/environment manipulation                            | Simulate unsupported or failed init path and confirm UI/provider summary show a truthful degraded state. |

_If none: "All phase behaviors have automated verification."_

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 90s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending

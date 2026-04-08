---
phase: 12
slug: real-page-dom-flow-closeout
status: passed
nyquist_compliant: true
wave_0_complete: true
created: 2026-04-08
---

# Phase 12 — Validation Strategy

> Per-phase validation contract for closing the final real-page DOM verification gaps left by milestone `v1.1`.

---

## Test Infrastructure

| Property               | Value                                                                    |
| ---------------------- | ------------------------------------------------------------------------ |
| **Framework**          | `vite-plus/test` + `svelte-check` + WXT production build + real-page UAT |
| **Config file**        | `vite.config.ts`, `apps/extension/tsconfig.json`                         |
| **Quick run command**  | `vp run extension#check`                                                 |
| **Focused suite**      | `vp run extension#test`                                                  |
| **Full suite command** | `vp run extension#build`                                                 |
| **Estimated runtime**  | ~20-180 seconds plus manual real-page verification                       |

---

## Sampling Rate

- **Before real-page verification starts:** Run `vp run extension#check`
- **If any code changes land:** Run `vp run extension#test`
- **Before phase closeout:** Run `vp run extension#build`
- **Before milestone audit rerun:** All baseline commands must be green
- **Max feedback latency:** 180 seconds for automated runs

---

## Per-Task Verification Map

| Task ID  | Plan | Wave | Requirement | Test Type                               | Automated Command                                                           | File Exists | Status   |
| -------- | ---- | ---- | ----------- | --------------------------------------- | --------------------------------------------------------------------------- | ----------- | -------- |
| 12-01-01 | 01   | 1    | OBS-02      | baseline regression + UAT artifact prep | `vp run extension#check`, `vp run extension#test`, `vp run extension#build` | ✅          | ✅ green |
| 12-01-02 | 01   | 1    | OBS-02      | real-page UAT closeout + traceability   | `vp run extension#check`, `vp run extension#test`, `vp run extension#build` | ✅          | ✅ green |

_Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky_

---

## Wave 0 Requirements

- [x] Existing `check`, `test`, and `build` flows pass on the current branch before real-page closeout.
- [x] A dedicated `12-UAT.md` artifact exists for the two remaining real-page DOM scenarios.
- [x] Phase 12 still requires explicit human verification of both real-page flows before completion can be claimed.

---

## Manual-Only Verifications

| Behavior                                                    | Requirement | Why Manual                                                    | Test Instructions                                                                                                                                                          |
| ----------------------------------------------------------- | ----------- | ------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Dynamic DOM updates on a real page translate incrementally  | OBS-02      | Requires observing late-added content on a live page          | Open a real page that appends visible text after initial load, trigger fallback DOM translation, then confirm newly added content is translated without a full-page rerun. |
| Restore-original flow on a real page fully restores content | OBS-02      | Requires observing the actual page state after fallback usage | On a real page that has already been fallback-translated, switch back to original or let native success retake ownership, then confirm the page is fully restored cleanly. |

---

## Validation Sign-Off

- [x] All tasks have automated verify or wave-level verification coverage
- [x] Sampling continuity: no 3 consecutive tasks without automated verify
- [x] `12-UAT.md` records both milestone-close DOM flows explicitly
- [x] No watch-mode or long-running commands
- [x] Feedback latency < 180s for automated runs
- [x] `nyquist_compliant: true` set in frontmatter after execution

**Approval:** approved 2026-04-08

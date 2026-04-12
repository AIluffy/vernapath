---
phase: 17
slug: diagnostics-and-verification-closeout
status: active
nyquist_compliant: true
wave_0_complete: true
created: 2026-04-12
---

# Phase 17 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property               | Value                                                                             |
| ---------------------- | --------------------------------------------------------------------------------- |
| **Framework**          | `vite-plus/test` on top of Vitest `4.1.1`                                         |
| **Config file**        | none explicit at repo root; tests run through `vp test` / `vp run extension#test` |
| **Quick run command**  | `vp run extension#test`                                                           |
| **Full suite command** | `vp run extension#test && vp run extension#check && vp run extension#build`       |
| **Estimated runtime**  | ~90 seconds                                                                       |

---

## Sampling Rate

- **After every task commit:** Run `vp run extension#test`
- **After every plan wave:** Run `vp run extension#test && vp run extension#check`
- **Before `$gsd-verify-work`:** Full suite must be green with `vp run extension#test && vp run extension#check && vp run extension#build`
- **Max feedback latency:** 90 seconds

---

## Per-Task Verification Map

| Task ID  | Plan | Wave | Requirement | Test Type     | Automated Command       | File Exists | Status   |
| -------- | ---- | ---- | ----------- | ------------- | ----------------------- | ----------- | -------- |
| 17-01-01 | 01   | 1    | CONF-02     | unit          | `vp run extension#test` | ✅          | ✅ green |
| 17-01-02 | 01   | 1    | CONF-02     | unit          | `vp run extension#test` | ✅          | ✅ green |
| 17-02-01 | 02   | 2    | COMP-02     | unit          | `vp run extension#test` | ✅          | ✅ green |
| 17-02-02 | 02   | 2    | COMP-02     | unit + manual | `vp run extension#test` | ✅          | ✅ green |

_Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky_

---

## Wave 0 Requirements

- [x] `apps/extension/src/lib/shared/runtime-summary.test.ts` — Wave 1 test-first summary-contract coverage for dashboard diagnostics payloads under `CONF-02`
- [x] `apps/extension/src/lib/shared/page-debug-panel.test.ts` — Wave 1 test-first debug snapshot or route-summary shaping coverage for Phase 17 provider-attempt and route-summary payload changes
- [x] `.planning/phases/17-diagnostics-and-verification-closeout/17-HUMAN-UAT.md` — manual milestone-close checklist for dynamic DOM, restore-original, local-first ordering, remote-provider posture, and failure classification

---

## Manual-Only Verifications

| Behavior                                                                                          | Requirement      | Why Manual                                                                    | Test Instructions                                                                      |
| ------------------------------------------------------------------------------------------------- | ---------------- | ----------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| Dynamic DOM translation remains explainable after fallback translation on a real page             | COMP-02          | Requires real content mutation timing and browser page behavior               | Follow `17-HUMAN-UAT.md` section `Dynamic DOM translation`.                            |
| Restore-original returns the page to a clean idle state                                           | COMP-02          | Requires real-page DOM restore behavior and transition observation            | Follow `17-HUMAN-UAT.md` section `Restore-original`.                                   |
| Local-first ordering remains truthful with remote providers enabled but blocked or setup-required | CONF-02, COMP-02 | Depends on actual settings posture, permissions, and page/runtime environment | Follow `17-HUMAN-UAT.md` section `Local-first ordering with remote providers enabled`. |
| Unsupported or degraded WebLLM state remains non-misleading                                       | CONF-02, COMP-02 | Browser capability and offscreen/runtime posture can vary by environment      | Follow `17-HUMAN-UAT.md` section `Unsupported or degraded WebLLM posture`.             |
| Offscreen-hosted execution remains explainable end to end                                         | COMP-02          | Requires browser runtime and offscreen document behavior                      | Follow `17-HUMAN-UAT.md` section `Offscreen-hosted execution explanation`.             |

---

## Validation Sign-Off

- [x] All tasks have `<automated>` verify or Wave 0 dependencies
- [x] Sampling continuity: no 3 consecutive tasks without automated verify
- [x] Wave 0 covers all MISSING references
- [x] No watch-mode flags
- [x] Feedback latency < 90s
- [x] `nyquist_compliant: true` set in frontmatter

**Approval:** Ready for milestone-close human verification via `17-HUMAN-UAT.md`

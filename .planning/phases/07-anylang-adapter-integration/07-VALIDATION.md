---
phase: 7
slug: anylang-adapter-integration
status: passed
nyquist_compliant: true
wave_0_complete: true
created: 2026-04-05
---

# Phase 7 — Validation Strategy

> Per-phase validation contract for curated `anylang` adapter integration and scheduler-backed batching.

---

## Test Infrastructure

| Property               | Value                                              |
| ---------------------- | -------------------------------------------------- |
| **Framework**          | `svelte-check` + WXT production build verification |
| **Config file**        | `apps/extension/tsconfig.json`                     |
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

| Task ID | Plan | Wave | Requirement   | Test Type                   | Automated Command        | File Exists | Status   |
| ------- | ---- | ---- | ------------- | --------------------------- | ------------------------ | ----------- | -------- |
| 7-01-01 | 01   | 1    | TRN-01,TRN-02 | dependency/type/integration | `vp run extension#check` | ✅          | ✅ green |
| 7-01-02 | 01   | 1    | TRN-01,TRN-02 | integration                 | `vp run extension#check` | ✅          | ✅ green |
| 7-02-01 | 02   | 2    | TRN-01,TRN-02 | type/integration            | `vp run extension#check` | ✅          | ✅ green |
| 7-02-02 | 02   | 2    | TRN-03        | integration/manual-assisted | `vp run extension#build` | ✅          | ✅ green |

_Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky_

---

## Wave 0 Requirements

- [x] Existing infrastructure covered all phase requirements; no new framework install was required.
- [x] `vp run extension#check` and `vp run extension#build` passed on 2026-04-08 during Phase 11 verification backfill.

---

## Manual-Only Verifications

| Behavior                             | Requirement    | Why Manual                                                                 | Test Instructions                                                                                                                             |
| ------------------------------------ | -------------- | -------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Transport-Aware Provider Diagnostics | TRN-01, TRN-02 | Requires runtime/status surface inspection rather than build success alone | Completed in `07-UAT.md` with `result: pass`; the runtime surfaces showed registered anylang providers without making them active by default. |
| Local-First Provider Ordering        | TRN-02         | Requires route-order inspection across local and remote providers          | Completed in `07-UAT.md` with `result: pass`; existing local providers remained ahead of remote adapters by default.                          |
| ChatGPT Gateway Posture              | TRN-01, TRN-02 | Requires setup-state inspection for a gateway-backed remote adapter        | Completed in `07-UAT.md` with `result: pass`; ChatGPT stayed disabled by default and setup-required without a gateway/base URL.               |
| Scheduler-Backed Batch Translation   | TRN-03         | Requires observing batch-path behavior rather than static code shape       | Completed in `07-UAT.md` with `result: pass`; page fallback translation used the batch-oriented path through `translation.batch`.             |
| Provider-Variant Cache Isolation     | TRN-03         | Requires semantic verification across transport/model/base-url variants    | Completed in `07-UAT.md` with `result: pass`; cached translations did not bleed across provider variants.                                     |

---

## Validation Sign-Off

- [x] All tasks have automated verify or wave-level verification coverage
- [x] Sampling continuity: no 3 consecutive tasks without automated verify
- [x] No watch-mode or long-running commands
- [x] Feedback latency < 90s for the original phase execution; Phase 11 backfill reconfirmed with fresh green `check` and `build`
- [x] `nyquist_compliant: true` set in frontmatter

**Approval:** approved 2026-04-08

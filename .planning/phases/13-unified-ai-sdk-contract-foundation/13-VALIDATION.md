---
phase: 13
slug: unified-ai-sdk-contract-foundation
status: complete
nyquist_compliant: true
wave_0_complete: true
created: 2026-04-10
---

# Phase 13 — Validation Strategy

> Per-phase validation contract for introducing the project-owned AI SDK execution seam without weakening existing translation policy guarantees.

---

## Test Infrastructure

| Property               | Value                                                    |
| ---------------------- | -------------------------------------------------------- |
| **Framework**          | `vite-plus/test` + `svelte-check` + WXT production build |
| **Config file**        | `vite.config.ts`, `apps/extension/tsconfig.json`         |
| **Quick run command**  | `vp run extension#check`                                 |
| **Focused suite**      | `vp run extension#test`                                  |
| **Full suite command** | `vp run extension#build`                                 |
| **Estimated runtime**  | ~20-180 seconds                                          |

---

## Sampling Rate

- **After every task commit:** Run `vp run extension#check`
- **After every plan wave:** Run `vp run extension#test`
- **Before `$gsd-verify-work`:** Run `vp run extension#build`
- **Max feedback latency:** 180 seconds for automated runs

---

## Per-Task Verification Map

| Task ID  | Plan | Wave | Requirement        | Test Type                             | Automated Command                                 | File Exists | Status   |
| -------- | ---- | ---- | ------------------ | ------------------------------------- | ------------------------------------------------- | ----------- | -------- |
| 13-01-01 | 01   | 1    | TRANS-01, TRANS-02 | contract/type + dispatcher regression | `vp run extension#check && vp run extension#test` | ✅          | ✅ green |
| 13-01-02 | 01   | 1    | TRANS-01, TRANS-02 | messaging/dispatcher integration      | `vp run extension#test`                           | ✅          | ✅ green |
| 13-02-01 | 02   | 2    | TRANS-01, CONF-03  | registry/settings/policy              | `vp run extension#check`                          | ✅          | ✅ green |
| 13-02-02 | 02   | 2    | TRANS-02, CONF-03  | routing/restore/policy regression     | `vp run extension#test && vp run extension#build` | ✅          | ✅ green |

_Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky_

---

## Wave 0 Requirements

- [x] Existing `check`, `test`, and `build` flows remain the validation baseline; no new framework install is required in this phase.
- [x] `vp run extension#check`, `vp run extension#test`, and `vp run extension#build` pass after the unified dispatcher and contract seams land.
- [x] `apps/extension/src/lib/translation/router.test.ts` or equivalent regression coverage asserts `native-site-switch`, `blocked-by-policy`, `blocked-by-transport`, `setup-required`, and the lite-mode block after the contract refactor.

---

## Manual-Only Verifications

| Behavior                                                                    | Requirement | Why Manual                                                    | Test Instructions                                                                                                                                                                                                             |
| --------------------------------------------------------------------------- | ----------- | ------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Native First and remote opt-in still explain why a provider is skipped      | CONF-03     | Requires reading provider summaries and route traces together | Use the dashboard/debug surfaces to confirm disabled or unconfigured providers still report truthful `blocked-by-policy`, `blocked-by-transport`, or setup-required reasons.                                                  |
| Fallback translation still restores and traces through the unified contract | TRANS-02    | Requires observing real runtime flow rather than static types | Trigger fallback translation and restore on a page, then verify the route trace still reports the same provider ids and records a `restore-success` outcome while the underlying execution path uses the new dispatcher seam. |

---

## Validation Sign-Off

- [x] All tasks have automated verify or wave-level verification coverage
- [x] Sampling continuity: no 3 consecutive tasks without automated verify
- [x] Wave 0 covers the route-trace or policy regression assertion required by Phase 13
- [x] No watch-mode or long-running commands
- [x] Feedback latency < 180s for automated runs
- [x] `nyquist_compliant: true` set in frontmatter after execution

**Approval:** approved 2026-04-11

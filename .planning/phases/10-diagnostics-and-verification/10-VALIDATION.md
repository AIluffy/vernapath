---
phase: 10
slug: diagnostics-and-verification
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-04-06
---

# Phase 10 — Validation Strategy

> Per-phase validation contract for provider-route observability, release-readiness diagnostics, and milestone-closing verification coverage.

---

## Test Infrastructure

| Property               | Value                                                                 |
| ---------------------- | --------------------------------------------------------------------- |
| **Framework**          | `vite-plus/test` + `svelte-check` + WXT production build verification |
| **Config file**        | `vite.config.ts`, `apps/extension/tsconfig.json`                      |
| **Quick run command**  | `vp run extension#check`                                              |
| **Focused suite**      | `vp run extension#test`                                               |
| **Full suite command** | `vp run extension#build`                                              |
| **Estimated runtime**  | ~20-120 seconds                                                       |

---

## Sampling Rate

- **After every task commit:** Run `vp run extension#check`
- **After trace/checklist helpers land:** Run `vp run extension#test`
- **After every plan wave:** Run `vp run extension#build`
- **Before `$gsd-verify-work`:** Full suite must be green
- **Max feedback latency:** 120 seconds

---

## Per-Task Verification Map

| Task ID  | Plan | Wave | Requirement   | Test Type                       | Automated Command                                 | File Exists | Status     |
| -------- | ---- | ---- | ------------- | ------------------------------- | ------------------------------------------------- | ----------- | ---------- |
| 10-01-01 | 01   | 1    | OBS-01        | runtime/session integration     | `vp run extension#check`                          | ✅          | ⬜ pending |
| 10-01-02 | 01   | 1    | OBS-01        | diagnostics summary integration | `vp run extension#check`                          | ✅          | ⬜ pending |
| 10-02-01 | 02   | 2    | OBS-01,OBS-02 | release-readiness integration   | `vp run extension#check`                          | ✅          | ⬜ pending |
| 10-02-02 | 02   | 2    | OBS-02        | focused contract tests + build  | `vp run extension#test`, `vp run extension#build` | ✅          | ⬜ pending |

_Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky_

---

## Wave 0 Requirements

- [ ] Existing `check` and `build` flows still pass before Phase 10 closes
- [ ] Phase 10 adds a focused extension `test` entrypoint for stable contract coverage
- [ ] No live remote-provider dependency is required for automated verification

---

## Manual-Only Verifications

| Behavior                                                                                    | Requirement   | Why Manual                                                   | Test Instructions                                                                                                                                                                                                             |
| ------------------------------------------------------------------------------------------- | ------------- | ------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Debug panel shows the latest provider route trace with skip reasons and selected transport  | OBS-01        | Requires inspecting the user-facing diagnostics payload      | Open the page diagnostics surface after a fallback decision and confirm the latest trace lists candidate providers, skips, the chosen provider, and the chosen transport rather than only a single provider-selection string. |
| Blocked remote-provider and gateway/setup-required states are visible before execution      | OBS-01,OBS-02 | Requires checking real diagnostics copy and settings posture | Leave a remote provider disabled or missing base URL/gateway configuration and confirm diagnostics explain why it is blocked or setup-required instead of silently disappearing.                                              |
| Dynamic DOM translation and restore-original flows update the diagnostics surface correctly | OBS-01,OBS-02 | Requires observing live page mutation and restore behavior   | Trigger fallback translation on a page with late-loaded content, then restore original/native content and confirm the diagnostics surface reflects translated/restoring/restored outcomes without stale ownership.            |
| Native-first success and fallback downgrade remain explainable                              | OBS-01,OBS-02 | Requires checking end-to-end runtime behavior                | Use one case where native switching succeeds and one where fallback takes over, then confirm the diagnostics and release-readiness surfaces explain the outcome and any downgrade reason.                                     |

---

## Validation Sign-Off

- [ ] All tasks have automated verify or wave-level verification coverage
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] No watch-mode or long-running commands
- [ ] Feedback latency < 120s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending

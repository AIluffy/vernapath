---
phase: 5
slug: diagnostics-and-hardening
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-03-29
---

# Phase 5 — Validation Strategy

> Per-phase validation contract for summary visibility, hardware diagnostics, and final hardening coverage.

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

| Task ID | Plan | Wave | Requirement   | Test Type                   | Automated Command        | File Exists | Status     |
| ------- | ---- | ---- | ------------- | --------------------------- | ------------------------ | ----------- | ---------- |
| 5-01-01 | 01   | 1    | OBS-01        | type/integration            | `vp run extension#check` | ✅          | ⬜ pending |
| 5-01-02 | 01   | 1    | OBS-01,OBS-02 | integration/manual-assisted | `vp run extension#build` | ✅          | ⬜ pending |
| 5-02-01 | 02   | 2    | OBS-01        | type/integration            | `vp run extension#check` | ✅          | ⬜ pending |
| 5-02-02 | 02   | 2    | OBS-01,OBS-02 | integration/manual-assisted | `vp run extension#build` | ✅          | ⬜ pending |

_Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky_

---

## Wave 0 Requirements

- [ ] Existing extension verification commands remain sufficient; no new framework install required
- [ ] `vp run extension#check` and `vp run extension#build` pass before closing the phase

---

## Manual-Only Verifications

| Behavior                                                                         | Requirement | Why Manual                                                             | Test Instructions                                                                                                                                   |
| -------------------------------------------------------------------------------- | ----------- | ---------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Provider/runtime surfaces explain supported versus unsupported WebLLM states     | OBS-01      | Requires real runtime/browser combinations and user-facing text review | Open the dashboard/runtime summary in both a WebGPU-capable and constrained environment and confirm the explanation stays truthful.                 |
| Hardware diagnostics help explain WebLLM constraints without overstating support | OBS-02      | Requires browser/device-specific capability observation                | Inspect the diagnostics surface and confirm WebGPU/browser information is visible and framed as capability context rather than a success guarantee. |
| Final verification surface includes route downgrade and host rebuild scenarios   | OBS-01      | Cross-phase behavior spans routing, runtime, and summary layers        | Trigger degraded scenarios and confirm release checklist/UAT language covers init, rebuild, downgrade, and native-first precedence.                 |

---

## Validation Sign-Off

- [ ] All tasks have automated verify or wave-level verification coverage
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] No watch-mode or long-running commands
- [ ] Feedback latency < 90s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending

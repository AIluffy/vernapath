---
phase: 4
slug: translation-routing-upgrade
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-03-29
---

# Phase 4 — Validation Strategy

> Per-phase validation contract for guarded WebLLM translation routing and downgrade-safe fallback behavior.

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

| Task ID | Plan | Wave | Requirement | Test Type                   | Automated Command        | File Exists | Status     |
| ------- | ---- | ---- | ----------- | --------------------------- | ------------------------ | ----------- | ---------- |
| 4-01-01 | 01   | 1    | ROUTE-01    | type/integration            | `vp run extension#check` | ✅          | ⬜ pending |
| 4-01-02 | 01   | 1    | ROUTE-01    | integration/manual-assisted | `vp run extension#build` | ✅          | ⬜ pending |
| 4-02-01 | 02   | 2    | ROUTE-01    | type/integration            | `vp run extension#check` | ✅          | ⬜ pending |
| 4-02-02 | 02   | 2    | ROUTE-02    | integration/manual-assisted | `vp run extension#build` | ✅          | ⬜ pending |

_Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky_

---

## Wave 0 Requirements

- [ ] Existing extension verification commands remain sufficient; no new framework install required
- [ ] `vp run extension#check` and `vp run extension#build` pass before closing the phase

---

## Manual-Only Verifications

| Behavior                                                                                         | Requirement | Why Manual                                                                 | Test Instructions                                                                                                                             |
| ------------------------------------------------------------------------------------------------ | ----------- | -------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| WebLLM is skipped in disallowed mode/policy states with clear trace reasons                      | ROUTE-01    | Requires runtime state and settings combinations rather than static output | Switch between `lite` and `enhanced`, toggle provider settings, and confirm route attempts explain why WebLLM was skipped or allowed.         |
| WebLLM translation failure downgrades to deterministic fallback without hiding the failure chain | ROUTE-01    | Needs runtime/provider failure to be induced or observed                   | Force the selected provider to fail during translation and confirm the final result preserves attempted-provider trace plus downgrade reason. |
| Native switching still wins whenever site capability is available                                | ROUTE-02    | End-to-end product behavior spans background, resolver, and router         | Trigger a page with native language switching support and confirm translation fallback is not chosen unless native switching fails first.     |

---

## Validation Sign-Off

- [ ] All tasks have automated verify or wave-level verification coverage
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] No watch-mode or long-running commands
- [ ] Feedback latency < 90s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending

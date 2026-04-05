---
phase: 7
slug: anylang-adapter-integration
status: draft
nyquist_compliant: false
wave_0_complete: false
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

| Task ID | Plan | Wave | Requirement   | Test Type                   | Automated Command        | File Exists | Status     |
| ------- | ---- | ---- | ------------- | --------------------------- | ------------------------ | ----------- | ---------- |
| 7-01-01 | 01   | 1    | TRN-01,TRN-02 | dependency/type/integration | `vp run extension#check` | ✅          | ⬜ pending |
| 7-01-02 | 01   | 1    | TRN-01,TRN-02 | integration                 | `vp run extension#check` | ✅          | ⬜ pending |
| 7-02-01 | 02   | 2    | TRN-01,TRN-02 | type/integration            | `vp run extension#check` | ✅          | ⬜ pending |
| 7-02-02 | 02   | 2    | TRN-03        | integration/manual-assisted | `vp run extension#build` | ✅          | ⬜ pending |

_Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky_

---

## Wave 0 Requirements

- [ ] Existing infrastructure covers all phase requirements; no new framework install is required
- [ ] `vp run extension#check` and `vp run extension#build` pass before Phase 7 closes

---

## Manual-Only Verifications

| Behavior                                                                                    | Requirement | Why Manual                                                        | Test Instructions                                                                                                                                              |
| ------------------------------------------------------------------------------------------- | ----------- | ----------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Curated classic and LLM-backed providers register without outranking current local defaults | TRN-01      | Requires inspecting runtime behavior and route ordering together  | Open dashboard/debug/runtime surfaces after execution and confirm the curated `anylang` providers appear but remain below existing local providers by default. |
| Route attempts explain disabled, setup-required, and transport-blocked remote providers     | TRN-02      | Requires explanation-quality inspection rather than build success | Trigger at least one provider path with missing gateway/base URL or disabled experimental policy and confirm the route trace shows an explicit skip reason.    |
| Scheduler-backed batch execution avoids one-call-per-node behavior for `anylang` providers  | TRN-03      | Requires observing execution shape and batch path selection       | Run fallback translation on a page with multiple text nodes and confirm the selected `anylang` provider executes through `translation.batch` / offscreen.      |
| Cache or batch namespace distinguishes provider variants by transport/model/base URL        | TRN-03      | Requires checking semantics, not only types                       | Exercise at least two variant contexts and confirm cached or scheduler-reused results do not leak across transport or provider-variant boundaries.             |

---

## Validation Sign-Off

- [ ] All tasks have automated verify or wave-level verification coverage
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] No watch-mode or long-running commands
- [ ] Feedback latency < 90s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending

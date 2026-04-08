---
phase: 6
slug: provider-runtime-foundation
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-04-05
---

# Phase 6 — Validation Strategy

> Per-phase validation contract for the shared translation runtime foundation and current provider migration.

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
| 6-01-01 | 01   | 1    | PRV-01,PRV-02 | type/integration            | `vp run extension#check` | ✅          | ⬜ pending |
| 6-01-02 | 01   | 1    | PRV-01,PRV-02 | integration                 | `vp run extension#check` | ✅          | ⬜ pending |
| 6-02-01 | 02   | 2    | PRV-01,PRV-03 | type/integration            | `vp run extension#check` | ✅          | ⬜ pending |
| 6-02-02 | 02   | 2    | PRV-02,PRV-03 | integration/manual-assisted | `vp run extension#build` | ✅          | ⬜ pending |

_Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky_

---

## Wave 0 Requirements

- [ ] Existing extension verification commands remain sufficient; no new test framework install required
- [ ] `vp run extension#check` and `vp run extension#build` pass before Phase 6 closes

---

## Manual-Only Verifications

| Behavior                                                                                                       | Requirement | Why Manual                                                                | Test Instructions                                                                                                                                               |
| -------------------------------------------------------------------------------------------------------------- | ----------- | ------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Current `ollama`, `wasm-nmt`, and `webllm` fallback flows still appear correctly in runtime/provider summaries | PRV-03      | Requires checking runtime-facing behavior across multiple provider states | Open the dashboard/runtime surface after execution and confirm each existing provider still renders coherent status and selection detail.                       |
| Transport metadata and route skip reasons are surfaced consistently                                            | PRV-02      | Requires inspecting explanation quality, not only build success           | Trigger at least one blocked or unavailable provider path and confirm route traces or summaries mention transport and skip reason.                              |
| Settings normalization still honors preferred fallback provider and provider order after registry migration    | PRV-01      | Requires checking persisted settings behavior across migration            | Change provider preference/order in the dashboard, reload state, and confirm values normalize through the registry-backed model without reverting unexpectedly. |

---

## Validation Sign-Off

- [ ] All tasks have automated verify or wave-level verification coverage
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] No watch-mode or long-running commands
- [ ] Feedback latency < 90s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending

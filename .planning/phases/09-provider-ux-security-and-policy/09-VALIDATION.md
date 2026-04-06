---
phase: 9
slug: provider-ux-security-and-policy
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-04-06
---

# Phase 9 — Validation Strategy

> Per-phase validation contract for registry-driven provider settings, remote-provider safety messaging, and fallback policy guardrails.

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

| Task ID | Plan | Wave | Requirement   | Test Type                     | Automated Command        | File Exists | Status     |
| ------- | ---- | ---- | ------------- | ----------------------------- | ------------------------ | ----------- | ---------- |
| 9-01-01 | 01   | 1    | CFG-01        | type/integration              | `vp run extension#check` | ✅          | ⬜ pending |
| 9-01-02 | 01   | 1    | CFG-01        | UI/integration                | `vp run extension#check` | ✅          | ⬜ pending |
| 9-02-01 | 02   | 2    | CFG-02        | UI/policy integration         | `vp run extension#check` | ✅          | ⬜ pending |
| 9-02-02 | 02   | 2    | CFG-01,CFG-02 | routing/build/manual-assisted | `vp run extension#build` | ✅          | ⬜ pending |

_Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky_

---

## Wave 0 Requirements

- [ ] Existing infrastructure covers all phase requirements; no new framework install is required
- [ ] `vp run extension#check` and `vp run extension#build` pass before Phase 9 closes

---

## Manual-Only Verifications

| Behavior                                                                                        | Requirement   | Why Manual                                                        | Test Instructions                                                                                                                                                                               |
| ----------------------------------------------------------------------------------------------- | ------------- | ----------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Dynamic provider cards show enablement, transport, and setup state for curated remote providers | CFG-01        | Requires visual inspection of the dashboard settings surface      | Open Settings → Providers and confirm `LibreTranslate` and `ChatGPT` appear with provider-specific controls and setup state instead of being hidden behind hard-coded local-provider cards.     |
| Remote providers stay disabled by default and show explicit privacy/gateway guidance            | CFG-02        | Requires checking user-facing copy and interaction states         | Verify that `ChatGPT` and `LibreTranslate` start disabled, and that their cards explain text-leaving-device risk plus recommended `http-api` or gateway posture before the provider is enabled. |
| Fallback ordering excludes native switching and updates only enabled fallback providers         | CFG-01        | Requires verifying the settings interaction model, not just types | Open Settings → Translation & Fallback and confirm native switching is absent from the reorder control while enabled fallback providers can be moved deterministically.                         |
| Local-first routing remains the default after provider configuration changes                    | CFG-01,CFG-02 | Requires validating end-to-end posture after UI interaction       | Leave remote providers disabled or below local providers, then inspect the summary/runtime view to confirm the fallback route still prefers local providers before remote ones.                 |

---

## Validation Sign-Off

- [ ] All tasks have automated verify or wave-level verification coverage
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] No watch-mode or long-running commands
- [ ] Feedback latency < 90s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending

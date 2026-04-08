---
phase: 8
slug: dom-translation-engine-integration
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-04-05
---

# Phase 8 — Validation Strategy

> Per-phase validation contract for the `domtranslator` DOM engine cutover and session-safe restore behavior.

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
| 8-01-01 | 01   | 1    | DOM-01,DOM-02 | dependency/type/integration | `vp run extension#check` | ✅          | ⬜ pending |
| 8-01-02 | 01   | 1    | DOM-01        | integration                 | `vp run extension#check` | ✅          | ⬜ pending |
| 8-02-01 | 02   | 2    | DOM-01,DOM-03 | integration                 | `vp run extension#check` | ✅          | ⬜ pending |
| 8-02-02 | 02   | 2    | DOM-02,DOM-03 | integration/manual-assisted | `vp run extension#build` | ✅          | ⬜ pending |

_Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky_

---

## Wave 0 Requirements

- [ ] Existing infrastructure covers all phase requirements; no new framework install is required
- [ ] `vp run extension#check` and `vp run extension#build` pass before Phase 8 closes

---

## Manual-Only Verifications

| Behavior                                                                                    | Requirement   | Why Manual                                                   | Test Instructions                                                                                                                                                        |
| ------------------------------------------------------------------------------------------- | ------------- | ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Fallback translation uses the DOM engine boundary rather than direct manual node mutation   | DOM-01        | Requires checking runtime behavior on a real page            | Trigger fallback translation on a page with several visible text nodes and confirm the result reflects the new DOM engine path rather than the old `textContent` walk.   |
| Extension UI, editable surfaces, and code-like regions remain untouched                     | DOM-02        | Requires visual inspection across mixed DOM content          | Run fallback translation on a page containing the extension launcher, form fields, and code/preformatted regions and confirm those surfaces are not translated.          |
| Switching from fallback translation back to original or native content restores cleanly     | DOM-01,DOM-03 | Requires state-transition inspection, not only build success | Start fallback translation, then switch back to the original/native path and confirm previously translated content restores without leftover translated fragments.       |
| Dynamic DOM updates are translated incrementally without recursive loops or stale ownership | DOM-02,DOM-03 | Requires observing live DOM churn over time                  | Use a page with late-loaded or dynamically inserted content, keep fallback translation active, and confirm new content is translated without repeated flashing or drift. |

---

## Validation Sign-Off

- [ ] All tasks have automated verify or wave-level verification coverage
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] No watch-mode or long-running commands
- [ ] Feedback latency < 90s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending

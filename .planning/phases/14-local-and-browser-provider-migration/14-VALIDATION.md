---
phase: 14
slug: local-and-browser-provider-migration
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-04-11
---

# Phase 14 — Validation Strategy

> Per-phase validation contract for migrating Ollama and WebLLM execution onto AI SDK-backed providers without weakening the existing fallback and offscreen guarantees.

---

## Test Infrastructure

| Property               | Value                                                    |
| ---------------------- | -------------------------------------------------------- |
| **Framework**          | `vite-plus/test` + `svelte-check` + WXT production build |
| **Config file**        | `vite.config.ts`, `apps/extension/tsconfig.json`         |
| **Quick run command**  | `vp run extension#check`                                 |
| **Full suite command** | `vp run extension#test && vp run extension#build`        |
| **Estimated runtime**  | ~20-180 seconds                                          |

---

## Sampling Rate

- **After every task commit:** Run `vp run extension#check`
- **After every plan wave:** Run `vp run extension#test && vp run extension#build`
- **Before `$gsd-verify-work`:** Full suite must be green
- **Max feedback latency:** 180 seconds

---

## Per-Task Verification Map

| Task ID  | Plan | Wave | Requirement        | Test Type                          | Automated Command                                 | File Exists | Status     |
| -------- | ---- | ---- | ------------------ | ---------------------------------- | ------------------------------------------------- | ----------- | ---------- |
| 14-01-01 | 01   | 1    | AISDK-01, AISDK-02 | provider adapter + contract checks | `vp run extension#check`                          | ✅          | ⬜ pending |
| 14-01-02 | 01   | 1    | AISDK-01, AISDK-02 | provider runtime regression        | `vp run extension#test`                           | ✅          | ⬜ pending |
| 14-02-01 | 02   | 2    | AISDK-01, AISDK-02 | call-site migration + state wiring | `vp run extension#check`                          | ✅          | ⬜ pending |
| 14-02-02 | 02   | 2    | AISDK-02, COMP-01  | offscreen/build regression         | `vp run extension#test && vp run extension#build` | ✅          | ⬜ pending |

_Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky_

---

## Wave 0 Requirements

- [ ] Existing infrastructure covers all Phase 14 requirements; no new framework install is required.
- [ ] `vp run extension#check`, `vp run extension#test`, and `vp run extension#build` remain the validation baseline after AI SDK provider migration work lands.
- [ ] Phase 14 plans include automated checks for both provider execution migration and WebLLM offscreen-boundary preservation.

---

## Manual-Only Verifications

| Behavior                                                                           | Requirement | Why Manual                                                           | Test Instructions                                                                                                                                      |
| ---------------------------------------------------------------------------------- | ----------- | -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Ollama still uses the configured root endpoint and selected model after migration  | AISDK-01    | Requires live endpoint behavior and real local server compatibility  | Configure a local Ollama instance, run fallback translation, and confirm the selected model and endpoint semantics still match current settings UX.    |
| Browser AI WebLLM remains owned by offscreen and preserves warmup or restore flows | AISDK-02    | Requires observing real extension lifecycle and browser-host state   | Trigger WebLLM initialization and translation from the extension, then verify the runtime still executes through offscreen and preserves warmup state. |
| Non-LLM fallbacks such as WASM NMT remain viable when AI SDK providers are present | COMP-01     | Requires mixed-provider runtime behavior beyond static type coverage | Disable or break the AI SDK-backed providers and verify fallback can still route to `wasm-nmt` without regression.                                     |

---

## Validation Sign-Off

- [ ] All tasks have automated verify or wave-level verification coverage
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers the provider migration and offscreen-boundary regression checks required by Phase 14
- [ ] No watch-mode or long-running commands
- [ ] Feedback latency < 180s for automated runs
- [ ] `nyquist_compliant: true` set in frontmatter after execution

**Approval:** pending

---
phase: 19
slug: live-provider-uat-closure
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-04-13
---

# Phase 19 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property               | Value                                                                       |
| ---------------------- | --------------------------------------------------------------------------- |
| **Framework**          | Manual human-UAT plus existing Vite+ extension checks                       |
| **Config file**        | `apps/extension/package.json` and `.planning/config.json`                   |
| **Quick run command**  | `vp run extension#check && vp run extension#test`                           |
| **Full suite command** | `vp run extension#check && vp run extension#test && vp run extension#build` |
| **Estimated runtime**  | ~120 seconds plus manual provider runs                                      |

---

## Sampling Rate

- **After every task commit:** Rerun `vp run extension#check && vp run extension#test` if any code or settings change is made alongside the UAT work
- **After every plan wave:** Rerun `vp run extension#check && vp run extension#test && vp run extension#build` before updating archive-facing docs
- **Before `$gsd-verify-work`:** Full suite must be green
- **Max feedback latency:** 120 seconds for automated checks, plus manual runtime time for provider UAT

---

## Per-Task Verification Map

| Task ID  | Plan | Wave | Requirement | Test Type          | Automated Command                                                          | File Exists | Status     |
| -------- | ---- | ---- | ----------- | ------------------ | -------------------------------------------------------------------------- | ----------- | ---------- |
| 19-01-01 | 01   | 1    | AISDK-01    | manual / human UAT | `none — requires a live Ollama server and browser session`                 | ❌ W0       | ⬜ pending |
| 19-01-02 | 01   | 1    | AISDK-02    | manual / human UAT | `none — requires a WebGPU-capable browser and live extension session`      | ❌ W0       | ⬜ pending |
| 19-02-01 | 02   | 2    | AISDK-03    | manual / human UAT | `none — requires a configured gateway base URL, model, and network access` | ❌ W0       | ⬜ pending |
| 19-02-02 | 02   | 2    | AISDK-04    | manual / human UAT | `none — requires a live LM Studio server and browser session`              | ❌ W0       | ⬜ pending |

_Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky_

---

## Wave 0 Requirements

- [ ] `.planning/phases/19-live-provider-uat-closure/19-01-HUMAN-UAT.md` — human-UAT artifact for Ollama and Browser AI WebLLM
- [ ] `.planning/phases/19-live-provider-uat-closure/19-02-HUMAN-UAT.md` — human-UAT artifact for AI Gateway and LM Studio
- [ ] `.planning/phases/19-live-provider-uat-closure/19-VERIFICATION.md` — final archive-close verification handoff for the remaining provider evidence

---

## Manual-Only Verifications

| Behavior                                    | Requirement | Why Manual                                                                                  | Test Instructions                                                                                                                                                                                                   |
| ------------------------------------------- | ----------- | ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Live Ollama fallback translation            | AISDK-01    | Requires a reachable local Ollama server, configured model, and real browser extension flow | Configure Ollama in the extension, trigger fallback translation on a real page, record setup state, observed translation result, diagnostics evidence, and classify as `Pass`, `Expected blocked`, or `Regression`. |
| Live Browser AI WebLLM fallback translation | AISDK-02    | Requires real browser WebGPU/runtime support and offscreen execution                        | Attempt live WebLLM translation in a real browser session, record environment capability, observed result, diagnostics evidence, and final classification.                                                          |
| Live AI Gateway fallback translation        | AISDK-03    | Requires a configured remote gateway endpoint/model and real network conditions             | Attempt a real gateway-backed translation when configured; otherwise document the explicit policy/setup/environment block and classify it truthfully.                                                               |
| Live LM Studio fallback translation         | AISDK-04    | Requires a reachable local OpenAI-compatible LM Studio server and model                     | Configure LM Studio in the extension, attempt a real fallback translation, record setup state, result, diagnostics evidence, and classification.                                                                    |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 120s for automated checks
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending

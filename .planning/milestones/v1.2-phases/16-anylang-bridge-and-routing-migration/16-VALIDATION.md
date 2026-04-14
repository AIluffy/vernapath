---
phase: 16
slug: anylang-bridge-and-routing-migration
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-04-12
---

# Phase 16 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property               | Value                                                                                                                                                                          |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Framework**          | `vitest` via `vp run extension#test`                                                                                                                                           |
| **Config file**        | `apps/extension/package.json` script entrypoint                                                                                                                                |
| **Quick run command**  | `vp run extension#test -- src/lib/translation/providers/base.test.ts src/lib/translation/router.test.ts src/lib/translation/route-trace.test.ts src/lib/ai/dispatcher.test.ts` |
| **Full suite command** | `vp run extension#check && vp run extension#build && vp run extension#test`                                                                                                    |
| **Estimated runtime**  | ~90 seconds                                                                                                                                                                    |

---

## Sampling Rate

- **After every task commit:** Run `vp run extension#test -- src/lib/translation/providers/base.test.ts src/lib/translation/router.test.ts src/lib/translation/route-trace.test.ts src/lib/ai/dispatcher.test.ts`
- **After every plan wave:** Run `vp run extension#check && vp run extension#build && vp run extension#test`
- **Before `$gsd-verify-work`:** Full suite must be green
- **Max feedback latency:** 90 seconds

---

## Per-Task Verification Map

| Task ID  | Plan | Wave | Requirement | Test Type        | Automated Command                                                                                                                          | File Exists | Status     |
| -------- | ---- | ---- | ----------- | ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------ | ----------- | ---------- |
| 16-01-01 | 01   | 1    | ANYL-01     | unit             | `vp run extension#test -- src/lib/translation/providers/anylang/chatgpt.test.ts`                                                           | ❌ W0       | ⬜ pending |
| 16-01-02 | 01   | 1    | ANYL-02     | unit/integration | `vp run extension#test -- src/lib/translation/providers/base.test.ts src/lib/ai/dispatcher.test.ts`                                        | ✅ partial  | ⬜ pending |
| 16-02-01 | 02   | 2    | TRANS-03    | integration      | `vp run extension#test -- src/lib/translation/router.test.ts src/lib/translation/route-trace.test.ts src/lib/translation/pipeline.test.ts` | ❌ partial  | ⬜ pending |
| 16-02-02 | 02   | 2    | TRANS-03    | integration      | `vp run extension#test -- src/lib/messaging/offscreen-handlers.test.ts src/lib/translation/provider-status.test.ts`                        | ❌ W0       | ⬜ pending |

_Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky_

---

## Wave 0 Requirements

- [ ] `apps/extension/src/lib/translation/providers/anylang/chatgpt.test.ts` — bridge delegation and hard-pinned provider-context coverage for `ANYL-01` and `ANYL-02`
- [ ] `apps/extension/src/lib/translation/pipeline.test.ts` — fallback pipeline, cache identity, and route-trace coverage for `TRANS-03`
- [ ] `apps/extension/src/lib/messaging/offscreen-handlers.test.ts` — offscreen batch routing coverage if batch translation still crosses the offscreen seam
- [ ] `apps/extension/src/lib/translation/provider-status.test.ts` — direct coverage for any new managed translation bridge helper

---

## Manual-Only Verifications

| Behavior                                                                                                                                          | Requirement       | Why Manual                                                                                             | Test Instructions                                                                                                                                                                                                 |
| ------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------- | ------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Remote or local provider reconfiguration still surfaces the exact pinned provider variant in diagnostics after a bridge-triggered translation run | ANYL-02, TRANS-03 | Existing automated tests do not exercise the live extension dashboard and page debug surfaces together | Enable a bridge-capable provider, trigger fallback translation on a real page, then confirm the dashboard or page debug panel shows matching `providerId`, transport, base URL/model variant, and fallback reason |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 90s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending

---
status: passed
phase: 17-diagnostics-and-verification-closeout
source:
  - 17-VERIFICATION.md
started: 2026-04-12T12:49:15Z
updated: 2026-04-13T00:00:00+08:00
---

# Phase 17 Human UAT

Use this checklist for milestone-close verification on a real page after the automated suite passes.

## Classification Rules

- `Pass`: The page behavior and diagnostics match the expected outcome below.
- `Expected blocked`: A remote provider is `blocked by policy` or `setup-required`, or WebLLM is unsupported, and the UI explains that state truthfully.
- `Needs review`: A provider degrades or falls back cleanly, but the wording, selected provider, or fallback reason needs confirmation.
- `Regression`: Native-first ordering is broken, restore-original leaves stale mutations behind, dynamic DOM translation stops tracking, or diagnostics misreport the selected provider or failure reason.

## Real-Page Checks

### 1. Dynamic DOM translation

- Open a page that adds content after the initial load.
- Trigger fallback translation and wait for the first translated content to settle.
- Cause more content to appear.
- Expected:
  Dynamic DOM updates are translated or skipped coherently, and diagnostics still name the selected provider, transport, and outcome.
- Classify:
  `Pass` if new content stays explainable.
  `Regression` if translated ownership becomes stale or diagnostics stop matching the page.

Result: `Pass`
Notes: User reported pass.

### 2. Restore-original

- Trigger fallback translation on a page with visible text.
- Run restore-original.
- Expected:
  The page returns to original text, route traces show `restore-started` followed by `restore-success` or truthful `restore-skipped`, and no stale translated text remains.
- Classify:
  `Pass` if the page returns to a clean idle state.
  `Regression` if translated text remains or restore appears stuck.

Result: `Pass`
Notes: User reported pass.

### 3. Local-first ordering with remote providers enabled

- Enable at least one local provider and one remote provider.
- Leave the remote provider blocked by policy or setup-required.
- Trigger fallback translation.
- Expected:
  Diagnostics explain the remote blocked posture clearly, and the selected provider remains the local-first winner when it is ready.
- Classify:
  `Expected blocked` if the remote provider is truthfully skipped.
  `Regression` if a blocked remote provider is shown as selected or local-first ordering becomes misleading.

Result: `Pass`
Notes: User reported pass.

### 4. Unsupported or degraded WebLLM posture

- Use an environment where WebLLM is unsupported or intentionally degraded.
- Trigger translation or open diagnostics.
- Expected:
  WebLLM is labeled unsupported or degraded without pretending it is a release blocker when fallback stays coherent.
- Classify:
  `Expected blocked` for unsupported environment.
  `Needs review` for degraded fallback that recovers cleanly.
  `Regression` if wording hides the real limitation or the fallback path becomes misleading.

Result: `Pass`
Notes: User reported pass.

### 5. Offscreen-hosted execution explanation

- Trigger a path that uses offscreen-hosted batch translation.
- Open diagnostics after the translation completes.
- Expected:
  The selected provider identity, provider context, and offscreen execution remain explainable end to end.
- Classify:
  `Pass` if provider identity and offscreen behavior are visible and consistent.
  `Needs review` if offscreen execution works but the explanation is thin.
  `Regression` if diagnostics lose provider identity or misreport the execution path.

Result: `Pass`
Notes: User reported pass.

## Summary

total: 5
passed: 5
issues: 0
pending: 0
skipped: 0
blocked: 0

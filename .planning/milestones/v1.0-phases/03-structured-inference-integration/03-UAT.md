---
status: complete
phase: 03-structured-inference-integration
source:
  - .planning/phases/03-structured-inference-integration/03-01-SUMMARY.md
  - .planning/phases/03-structured-inference-integration/03-02-SUMMARY.md
started: 2026-03-29T04:03:00Z
updated: 2026-03-29T04:04:55Z
---

## Current Test

[testing complete]

## Tests

### 1. Structured detection runs through task-oriented generation without chat UI

expected: Trigger a page language detection flow that uses the LLM path. The feature should still behave like a product task rather than a chat tool: no new chat window, assistant conversation, or multi-turn session UI appears, and the detection request completes through the normal extension workflow.
result: pass

### 2. Structured detector output stays usable on a multilingual page

expected: On a page with a real language switcher or multiple locale cues, the detection flow should still produce a usable switcher result with supported languages and reasoning that matches the page, rather than degrading into freeform prose or an empty AI result.
result: pass

### 3. Malformed or weak AI output falls back safely

expected: If the WebLLM response is malformed, sparse, or otherwise unusable, the extension should continue with heuristic-compatible behavior instead of crashing, hanging, or surfacing raw parse errors.
result: pass

### 4. Weak AI hints do not overclaim language switcher support

expected: On a page without credible switcher evidence, the LLM path should stay conservative. It should not invent a language switcher, unsupported selectors, or an inflated supported-language list just because the model returned some weak JSON.
result: pass

## Summary

total: 4
passed: 4
issues: 0
pending: 0
skipped: 0
blocked: 0

## Gaps

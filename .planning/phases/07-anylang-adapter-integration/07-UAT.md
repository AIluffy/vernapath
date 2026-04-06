---
status: complete
phase: 07-anylang-adapter-integration
source:
  - 07-01-SUMMARY.md
  - 07-02-SUMMARY.md
started: 2026-04-05T14:52:34Z
updated: 2026-04-06T16:58:07Z
---

## Current Test

[testing complete]

## Tests

### 1. Transport-Aware Provider Diagnostics

expected: In the runtime or diagnostics surface, the new anylang providers appear as registered options but do not become active by default. LibreTranslate should look opt-in and transport-aware, and ChatGPT should show that it needs a configured http-api gateway/base URL before it can run.
result: pass

### 2. Local-First Provider Ordering

expected: Existing local providers remain ahead of the new remote adapters by default. Without manual reordering, the fallback route should still prefer Ollama, WASM NMT, or WebLLM before LibreTranslate or ChatGPT.
result: pass

### 3. ChatGPT Gateway Posture

expected: The ChatGPT provider is visible as an experimental remote adapter, stays disabled by default, and does not present itself as a browser-direct path. If no gateway/base URL is configured, it should remain setup-required rather than attempting execution.
result: pass

### 4. Scheduler-Backed Batch Translation

expected: When you trigger page fallback translation with a provider that supports anylang batching, multiple texts are translated through one batch-oriented path rather than one provider call per node. The run should still complete through the offscreen translation.batch bridge without special-case provider handling.
result: pass

### 5. Provider-Variant Cache Isolation

expected: Cached translation results do not bleed across provider variants. Changing transport, endpoint, or model context for a remote provider should not incorrectly reuse a prior cached result from a different variant.
result: pass

## Summary

total: 5
passed: 5
issues: 0
pending: 0
skipped: 0
blocked: 0

## Gaps

[]

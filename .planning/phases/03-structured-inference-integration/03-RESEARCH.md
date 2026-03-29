# Phase 3: Structured Inference Integration - Research

**Researched:** 2026-03-29
**Domain:** Structured WebLLM inference for native language switcher detection in the existing MV3 extension
**Confidence:** HIGH

<user_constraints>

## User Constraints

No dedicated `03-CONTEXT.md` exists yet, so this research uses locked constraints carried forward from project requirements, roadmap, and completed Phase 1/2 decisions.

### Locked Decisions

- Keep `Native First` intact. LLM inference can only supplement heuristic/native detection, never replace the resolver pipeline.
- Do not introduce chat UI, assistant-style flows, or multi-turn session state.
- Reuse the Phase 2 offscreen-hosted WebLLM runtime instead of creating a parallel execution path.
- Prefer task-oriented generation and normalization helpers over provider-specific logic inside detection modules.
- Keep deterministic fallback behavior when structured output is missing, malformed, or unavailable.

### the agent's Discretion

- Exact TypeScript shape for task presets and structured response helper APIs.
- Whether task presets live in shared AI types, runtime helpers, or inference modules, as long as the resulting contract stays reusable.
- How much prompt/schema tightening is needed before handing malformed output to heuristic normalization.

### Deferred Ideas (OUT OF SCOPE)

- Chat sessions, conversational memory, or copilot UI
- Multi-model orchestration and per-user model profiles
- Translation router policy changes beyond what detection needs

</user_constraints>

<research_summary>

## Summary

The current repo already has the beginnings of structured inference: `llm-detection.ts` sets `structured: true` and passes a symbolic schema name, while `webllm-offscreen-host.ts` already maps that flag to `response_format: { type: "json_object" }`. What is still missing is a proper task-oriented generation contract, stricter prompt/schema plumbing, and an explicit normalization boundary between raw model output and deterministic capability resolution.

The official WebLLM API reference confirms that `GenerationConfig` supports task-level controls such as `temperature`, `top_p`, `max_tokens`, `stop`, and `response_format`, and those values can be supplied per request rather than only at model load time. That matches this phase well: the extension does not need "chat mode", it needs low-temperature, bounded JSON generation for a single structured inference use case. The same docs also note that omitted request fields fall back to model defaults loaded during `reload()`, so task presets should set only the knobs that materially affect structured inference.

The existing local codebase points to a clean split:

- `apps/extension/src/lib/ai/use-cases/llm-detection.ts` should stay responsible for orchestration, provider choice, and deterministic fallback.
- `apps/extension/src/lib/language/inference/schema.ts` should become the canonical runtime shape and validation layer for structured detector output.
- `apps/extension/src/lib/ai/runtime/webllm-offscreen-host.ts` should be the only place that translates repo-specific task config into WebLLM request fields.

**Primary recommendation:** Plan Phase 3 in two steps. First, add reusable task-oriented generation presets plus a stricter structured-generation helper on the WebLLM path. Second, refit `llm-detection` and its schema/prompt helpers to consume that path and normalize malformed outputs back into heuristic-compatible detector results.

</research_summary>

<standard_stack>

## Standard Stack

### Core

| Library / Module                                               | Version / State | Purpose                                            | Why Standard                                                                                   |
| -------------------------------------------------------------- | --------------- | -------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `@mlc-ai/web-llm` `MLCEngine` request config                   | docs 0.2.82     | Per-request generation knobs and structured output | Official API exposes `GenerationConfig` and `response_format` directly on completion requests. |
| Existing offscreen WebLLM host                                 | repo current    | Single execution boundary for WebLLM work          | Phase 2 already established this as the truthful host-owned path.                              |
| Existing `llm-detection` use case and inference schema modules | repo current    | Structured detector orchestration                  | Current code already expresses the intended product boundary.                                  |

### Supporting

| Module                                                | Purpose                              | When to Use                                                                               |
| ----------------------------------------------------- | ------------------------------------ | ----------------------------------------------------------------------------------------- |
| `apps/extension/src/lib/ai/types.ts`                  | Shared task/generation contract      | Add reusable task preset fields here if multiple call sites need them.                    |
| `apps/extension/src/lib/language/inference/prompt.ts` | Prompt shaping for detector JSON     | Tighten schema phrasing and evidence instructions here rather than in the runtime.        |
| `apps/extension/src/lib/language/inference/schema.ts` | Runtime validation and normalization | Use this as the canonical parse/guard layer before capability resolution consumes output. |

### Alternatives Considered

| Instead of                  | Could Use                                    | Tradeoff                                                                       |
| --------------------------- | -------------------------------------------- | ------------------------------------------------------------------------------ |
| Shared task presets         | Ad hoc fields directly in `llm-detection.ts` | Faster once, but makes future structured use cases harder to add consistently. |
| JSON-only structured output | Free-form text and regex extraction          | Lower implementation cost, but much weaker determinism and recovery semantics. |
| WebLLM-only structured path | Parallel Ollama-specific formatting logic    | Adds divergence before routing/policy work in Phase 4.                         |

</standard_stack>

<architecture_patterns>

## Architecture Patterns

### Pattern 1: Task-Oriented Generation Presets

Use repo-level task presets to describe structured inference intent, then map them to concrete WebLLM request fields in the offscreen host.

```ts
type AiGenerationTask =
  | { kind: "structured-detection"; temperature: 0; maxTokens: 320 }
  | { kind: "translation"; temperature: 0.2; maxTokens: 256 };
```

Why this fits: it keeps `GenerationConfig` decisions reusable while avoiding raw WebLLM request details in use-case code.

### Pattern 2: Validate -> Normalize -> Resolve

Keep the structured inference pipeline in three explicit steps:

1. Ask provider for bounded JSON output.
2. Validate/normalize that payload against `LlmDetectorOutput`.
3. If validation fails, return heuristic-compatible fallback instead of bubbling malformed AI output downstream.

This matches the current resolver philosophy and preserves determinism.

### Pattern 3: Prompt/Schema Tightening at the Inference Boundary

The prompt should emphasize evidence ordering and output constraints, but schema validation should remain code-enforced in `schema.ts`.
Prompt instructions help reduce malformed output; code validation keeps correctness independent from model compliance.

### Anti-Patterns to Avoid

- Letting `llm-detection.ts` manually build low-level WebLLM request config inline
- Treating `"json_object"` as sufficient validation without a repo-level parser/normalizer
- Expanding this phase into translation routing or generalized AI policy work

</architecture_patterns>

<dont_hand_roll>

## Don't Hand-Roll

| Problem                    | Don't Build                                             | Use Instead                                                         | Why                                                         |
| -------------------------- | ------------------------------------------------------- | ------------------------------------------------------------------- | ----------------------------------------------------------- |
| Per-task generation tuning | Provider-specific `if (structured)` branches everywhere | Shared task preset contract + runtime mapping                       | Keeps future inference tasks composable.                    |
| Structured output trust    | Blind `JSON.parse()` + direct use                       | Parser guard + normalization helpers in `schema.ts`                 | Avoids malformed AI output leaking into resolver decisions. |
| Recovery behavior          | New fallback pathway separate from heuristics           | Existing heuristic-compatible fallback output in `llm-detection.ts` | Keeps product behavior stable when AI output is weak.       |

</dont_hand_roll>

<common_pitfalls>

## Common Pitfalls

### Pitfall 1: Treating JSON mode as schema compliance

`response_format: { type: "json_object" }` helps, but it does not guarantee every field or enum value is valid for the extension's detector schema.

### Pitfall 2: Mixing product policy with generation config

This phase should only introduce structured inference behavior. Routing priority, provider policy, and startup mode checks belong mainly to Phase 4.

### Pitfall 3: Overfitting prompts to one provider

Both WebLLM and other AI providers should be able to consume the same structured detector prompt contract where possible. Runtime/provider-specific request tuning should sit below the use case.

</common_pitfalls>

<sources>

## Sources

- WebLLM API Reference: [https://webllm.mlc.ai/docs/user/api_reference.html](https://webllm.mlc.ai/docs/user/api_reference.html)
- WebLLM Advanced Use Cases: [https://webllm.mlc.ai/docs/user/advanced_usage.html](https://webllm.mlc.ai/docs/user/advanced_usage.html)
- Local code:
  - `apps/extension/src/lib/ai/use-cases/llm-detection.ts`
  - `apps/extension/src/lib/language/inference/llm-detector.ts`
  - `apps/extension/src/lib/language/inference/schema.ts`
  - `apps/extension/src/lib/language/inference/prompt.ts`
  - `apps/extension/src/lib/ai/runtime/webllm-offscreen-host.ts`

</sources>

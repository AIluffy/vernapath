# Phase 14 Research: Local and Browser Provider Migration

## Scope

Phase 14 should migrate only the `ollama` and `webllm` execution backends onto AI SDK-backed adapters. The project-owned routing, policy, fallback ordering, offscreen messaging boundary, and non-LLM providers such as `wasm-nmt` should remain intact.

Current repo facts that constrain the implementation:

- Phase 13 already centralized provider execution behind `dispatchAiTranslate`, `dispatchAiTranslateBatch`, and `dispatchAiProviderTask` in [apps/extension/src/lib/ai/dispatcher.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/lib/ai/dispatcher.ts).
- Translation routing and provider lifecycle policy already live above the provider layer in [apps/extension/src/lib/translation/router.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/lib/translation/router.ts) and [apps/extension/src/lib/translation/provider-status.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/lib/translation/provider-status.ts).
- Ollama is still hand-rolled over direct HTTP in [apps/extension/src/lib/ai/providers/ollama.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/lib/ai/providers/ollama.ts).
- WebLLM is still hand-rolled through `@mlc-ai/web-llm` engine ownership in [apps/extension/src/lib/ai/providers/webllm.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/lib/ai/providers/webllm.ts), [apps/extension/src/lib/ai/runtime/webllm-runtime.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/lib/ai/runtime/webllm-runtime.ts), and [apps/extension/src/lib/ai/runtime/webllm-offscreen-host.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/lib/ai/runtime/webllm-offscreen-host.ts).

Recommended migration boundary:

- Keep the project-owned `AiProvider` interface and translation-runtime execution metadata.
- Replace only the provider-internal model invocation path with AI SDK Core + provider packages.
- Keep offscreen as the only owner of browser-side WebLLM model lifecycle.

## Standard Stack

Use this stack for Phase 14:

- `ai`
  - Use AI SDK Core for `generateText`.
  - Confidence: High.
  - Why: Phase 14’s goal is execution-path migration, not UI/chat primitives.
- `ollama-ai-provider-v2`
  - Use `createOllama()` or the default `ollama()` instance for Ollama-backed language model calls.
  - Confidence: High.
  - Why: This is the current maintained AI SDK Ollama provider aligned with AI SDK v5+ and supports browser usage plus custom `baseURL`.
- `@browser-ai/web-llm`
  - Use its AI SDK language-model wrapper for browser-side WebLLM execution.
  - Confidence: Medium.
  - Why: This is the current package documented specifically for AI SDK + in-browser WebLLM usage, but its docs are ahead of the repo’s current dependency state and appear to target AI SDK v6-era APIs.
- `@mlc-ai/web-llm`
  - Keep as the low-level runtime dependency only if `@browser-ai/web-llm` requires it transitively or if the project still needs direct engine ownership for offscreen-only lifecycle features that the Browser AI wrapper does not yet expose cleanly.
  - Confidence: Medium.
  - Why: The current runtime already depends on it directly at `^0.2.82`, and WebLLM’s official worker/service-worker APIs remain the underlying execution model.
- Existing project-owned seams
  - Keep [apps/extension/src/lib/ai/types.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/lib/ai/types.ts), [apps/extension/src/lib/translation/providers/base.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/lib/translation/providers/base.ts), [apps/extension/src/lib/messaging/background-handlers.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/lib/messaging/background-handlers.ts), and [apps/extension/src/lib/messaging/offscreen-handlers.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/lib/messaging/offscreen-handlers.ts) as the extension-owned orchestration layer.
  - Confidence: High.
  - Why: These files already encode `Native First`, routing, diagnostics, and host boundaries that the provider packages should not own.

Additional package decision:

- Add `ai` and `ollama-ai-provider-v2` explicitly to `apps/extension/package.json`.
- Add `@browser-ai/web-llm` only after validating its published package/version compatibility with the current AI SDK major used in the repo.
- Do not remove `@mlc-ai/web-llm` in the first migration commit. Remove or demote it only after Phase 14 verification proves the Browser AI wrapper fully covers initialization, warmup, unload, and progress reporting needs.

## Architecture Patterns

Use these patterns.

### 1. Keep a Project-Owned Adapter Layer Above AI SDK

Implementation pattern:

- `dispatcher.ts` remains the one place that resolves provider execution metadata.
- Each provider module creates a configured AI SDK model instance from project settings.
- Translation prompt construction stays project-owned.
- AI SDK only performs model invocation.

Prescriptive rule:

- Do not let router, provider-status, or messaging code call AI SDK providers directly.
- Do not leak AI SDK model instances outside provider modules or the offscreen host.

Reason:

- The repo already has a stable translation contract and execution metadata format. Replacing that with raw AI SDK objects would create unnecessary churn before Phases 16 and 17.

Confidence: High.

### 2. Keep WebLLM Lifecycle Ownership in Offscreen

Implementation pattern:

- Background remains the coordinator.
- Offscreen remains the browser-runtime execution host.
- Offscreen owns WebLLM model session creation, warmup, unload, and progress events.
- The Browser AI model wrapper is instantiated inside the offscreen host, not in background and not in content scripts.

Prescriptive rule:

- Keep the current `background -> offscreen.task -> offscreen host -> provider call` path for `webllm`.
- Do not move WebLLM execution into the extension service worker.
- Do not instantiate one WebLLM model per translation request.

Reason:

- WebLLM officially supports workers and service workers, but its own docs warn that service workers can be killed at any time and require heartbeat/error handling. The repo’s existing offscreen ownership model is a better match for extension lifecycle control.

Confidence: High.

### 3. Treat Provider Status and Translation Execution as Separate Seams

Implementation pattern:

- Translation calls use AI SDK.
- Readiness/model discovery remains a thin project-owned seam.
- Ollama status may continue to probe endpoint/model availability independently of generation.
- WebLLM status may continue to map offscreen host state into `AiProviderState`.

Prescriptive rule:

- Replace hand-rolled text generation first.
- Keep simple provider health checks if the AI SDK provider does not expose equivalent readiness primitives.

Reason:

- AI SDK standardizes model invocation, not extension-specific readiness semantics like `"download-required"`, `"warming-up"`, or `"unsupported"`.

Confidence: High.

### 4. Keep Batch Translation Above the Provider Layer

Implementation pattern:

- `dispatchAiTranslateBatch` remains project-owned.
- Batch translation should call the same single-translation provider path with controlled concurrency unless a provider-specific batch primitive is already proven and preserves route trace semantics.

Prescriptive rule:

- Do not introduce a provider-specific batching abstraction in Phase 14.

Reason:

- Phase 14 success criteria are about provider migration, not changing cache identity, batching semantics, or route traces. Those are Phase 16 concerns.

Confidence: High.

### 5. Normalize Ollama Settings at the Adapter Boundary

Implementation pattern:

- Keep existing user-facing setting semantics: root endpoint and selected model.
- Internally derive the AI SDK provider `baseURL` from the stored root URL.
- Preserve current defaults: `http://127.0.0.1:11434` and `llama3.2:3b`.

Prescriptive rule:

- Store the root URL in settings for compatibility.
- Append the correct path prefix only inside the provider adapter.

Reason:

- Current code probes both `/api/tags` and `/v1/models` against a root base URL. The AI SDK Ollama provider expects a provider base URL prefix, so the normalization must be internal to avoid breaking existing settings and diagnostics.

Confidence: High.

### 6. Use Translation-Specific Prompt Builders, Not Generic Chat Wiring

Implementation pattern:

- Build one project-owned prompt formatter for translation.
- Call `generateText` with deterministic settings for translation (`temperature: 0`, tight token cap, “return only translated text” instruction).

Prescriptive rule:

- Do not add chat/session abstractions for fallback translation.
- Do not expose AI SDK UI hooks or streaming APIs in Phase 14.

Reason:

- Fallback translation is a synchronous backend capability inside the extension runtime, not a chat surface.

Confidence: High.

## Don't Hand-Roll

Do not hand-roll these pieces.

- Ollama request formatting and response parsing
  - Use `ollama-ai-provider-v2` via AI SDK instead of manually switching between `/v1/chat/completions` and `/api/generate`.
  - Confidence: High.
- AI SDK model invocation plumbing
  - Use `generateText` and provider model factories instead of custom fetch wrappers that recreate AI SDK behavior.
  - Confidence: High.
- WebLLM model adapter surface
  - Use the Browser AI model wrapper for AI SDK compatibility instead of inventing a project-owned AI SDK `LanguageModel` adapter unless package compatibility blocks it.
  - Confidence: Medium.
- Worker/service-worker protocol owned by WebLLM itself
  - Reuse official WebLLM worker patterns. Only own the extension-specific offscreen messaging seam.
  - Confidence: High.
- JSON-mode / response-format request details
  - Let AI SDK/provider packages map response-format settings rather than manually shaping provider-specific payloads.
  - Confidence: High.
- Provider fallback ordering and policy logic
  - Keep existing router/provider-status code. Do not re-encode routing decisions inside provider adapters.
  - Confidence: High.
- Non-LLM fallback behavior
  - Leave `wasm-nmt` and other non-LLM providers untouched in Phase 14.
  - Confidence: High.

Allowed custom code in Phase 14:

- Settings-to-provider-instance normalization.
- Mapping AI SDK responses into the project’s `AiTranslateResult` and execution metadata.
- Offscreen state/lifecycle mapping for WebLLM.
- Thin readiness probes where AI SDK does not provide extension-appropriate status primitives.

## Common Pitfalls

### 1. Ollama `baseURL` Semantics Are Easy to Get Wrong

Problem:

- Current repo settings store a root URL like `http://127.0.0.1:11434`.
- AI SDK Ollama providers typically expect the Ollama API prefix in `baseURL`.

What to do:

- Normalize the root URL once in the provider adapter.
- Keep diagnostics and endpoint inspection compatible with the existing root URL.

Confidence: High.

### 2. Browser CORS Still Applies to Ollama

Problem:

- “Local” does not mean CORS-free when the caller is a browser extension or browser runtime.
- Ollama browser integrations regularly fail on origin policy/configuration mismatch.

What to do:

- Keep endpoint probing and failure messages explicit.
- Verify extension-origin access against the user’s Ollama configuration during implementation testing.

Confidence: Medium.

### 3. Browser AI Docs and Published Package Reality May Be Out of Sync

Problem:

- Browser AI docs describe AI SDK integration and package-level wrappers, but the repo does not currently depend on those packages.
- The docs appear to target AI SDK v6-era APIs while npm currently shows AI SDK v5 as latest.

What to do:

- Validate installability and exact API surface before coding the full migration.
- If package compatibility blocks immediate adoption, keep the offscreen host and introduce a thin compatibility layer that isolates the temporary gap to the `webllm` provider module only.

Confidence: Medium.

### 4. Service Worker Ownership Is the Wrong Default for WebLLM in This Extension

Problem:

- WebLLM supports service workers, but the official docs warn that the browser can kill them at any time.
- The extension already has an offscreen boundary with explicit lifecycle handling.

What to do:

- Keep WebLLM in offscreen.
- Treat background as coordinator only.

Confidence: High.

### 5. Readiness Semantics Do Not Map 1:1 to AI SDK

Problem:

- The extension exposes statuses such as `download-required`, `initializing`, and `warming-up`.
- AI SDK providers focus on invocation, not long-lived lifecycle state.

What to do:

- Preserve the existing `AiProviderState` state machine.
- Map Browser AI/WebLLM lifecycle events into that state machine instead of deleting the state model.

Confidence: High.

### 6. WebLLM Initialization Must Stay Serialized

Problem:

- The current host correctly guards initialization and warmup with single-flight promises.
- Replacing the backend without preserving this guard will trigger duplicate downloads, duplicate model loads, or racey status updates.

What to do:

- Keep one session per model per offscreen host.
- Preserve single-flight initialization/warmup semantics during migration.

Confidence: High.

### 7. Do Not Let Phase 14 Accidentally Expand Into Phase 16

Problem:

- It is tempting to refactor batching, cache identity, route traces, and `anylang` call paths while touching providers.

What to do:

- Limit this phase to adapter swap plus call-site migration for `ollama` and `webllm`.
- Leave routing semantics and `anylang` bridge work unchanged.

Confidence: High.

## Code Examples

These examples show the implementation shape that Phase 14 should follow. They are patterns, not copy-paste-complete code.

### 1. Ollama Adapter Backed by AI SDK

```ts
import { generateText } from "ai";
import { createOllama } from "ollama-ai-provider-v2";

function createOllamaModel(input: { rootBaseUrl: string; model: string }) {
  const apiBaseUrl = `${normalizeBaseUrl(input.rootBaseUrl).replace(/\/$/, "")}/api`;
  const provider = createOllama({ baseURL: apiBaseUrl });
  return provider(input.model);
}

export async function translateWithOllamaSdk(input: {
  rootBaseUrl: string;
  model: string;
  sourceLanguage?: string;
  targetLanguage: string;
  text: string;
}) {
  const { text } = await generateText({
    model: createOllamaModel(input),
    system: "Translate the provided text and return only the translated result.",
    prompt: [
      `Target language: ${input.targetLanguage}`,
      input.sourceLanguage ? `Source language: ${input.sourceLanguage}` : undefined,
      input.text,
    ]
      .filter(Boolean)
      .join("\n"),
    temperature: 0,
    maxOutputTokens: 256,
  });

  return text.trim();
}
```

Use this pattern because it preserves current settings semantics while removing the custom Ollama request/response stack.

### 2. WebLLM Provider Owned by Offscreen Host

```ts
import { generateText } from "ai";
import { webLLM } from "@browser-ai/web-llm";

let sessionPromise: Promise<ReturnType<typeof webLLM>> | null = null;

async function getWebLlmModel(modelId: string) {
  if (!sessionPromise) {
    sessionPromise = Promise.resolve(
      webLLM(modelId, {
        initProgressCallback(progress) {
          updateHostStateFromProgress(progress);
        },
      }),
    );
  }

  return sessionPromise;
}

export async function translateWithWebLlmSdk(input: {
  model: string;
  sourceLanguage?: string;
  targetLanguage: string;
  text: string;
}) {
  const model = await getWebLlmModel(input.model);

  const result = await generateText({
    model,
    system: "Translate the provided text and return only the translated result.",
    prompt: [
      `Target language: ${input.targetLanguage}`,
      input.sourceLanguage ? `Source language: ${input.sourceLanguage}` : undefined,
      input.text,
    ]
      .filter(Boolean)
      .join("\n"),
    temperature: 0,
    maxOutputTokens: 256,
  });

  return result.text.trim();
}
```

Use this pattern only inside offscreen ownership. Do not construct this model in background handlers or content scripts.

### 3. Provider Module Stays Project-Owned

```ts
export const ollamaAiProvider: AiProvider = {
  id: "ollama",
  async getStatus() {
    return createStatusFromEndpointProbe();
  },
  async ensureReady() {
    const status = await this.getStatus();
    if (!status.available) {
      throw new Error(status.message ?? "Ollama is not ready.");
    }
  },
  async translate(input) {
    const config = await getResolvedConfig();
    return {
      providerId: "ollama",
      model: config.modelId,
      text: await translateWithOllamaSdk({
        rootBaseUrl: config.baseUrl,
        model: input.model ?? config.modelId,
        sourceLanguage: input.sourceLang,
        targetLanguage: input.targetLang,
        text: input.text,
      }),
    };
  },
};
```

Keep this shape so the rest of the extension does not learn AI SDK-specific types.

### 4. Offscreen Boundary Remains Stable

```ts
if (execution.host === "offscreen") {
  return dispatchOffscreenProviderCall({
    providerId: "webllm",
    sourceLanguage,
    targetLanguage,
    text,
    model,
  });
}

return localProvider.translate({
  sourceLang: sourceLanguage,
  targetLang: targetLanguage,
  text,
  model,
});
```

Do not collapse background and offscreen responsibilities during this migration.

## Recommended Implementation Approach

Execute Phase 14 in this order:

1. Add AI SDK Core and the Ollama provider package.
2. Swap Ollama translation execution from custom fetches to `generateText`.
3. Keep Ollama status/model inspection as a thin project-owned seam until diagnostics work proves more refactoring is worth it.
4. Add the Browser AI WebLLM package only after confirming exact published API compatibility.
5. Keep the offscreen host and migrate only its internal model invocation path to the Browser AI/WebLLM AI SDK wrapper.
6. Preserve the current `AiProviderState` lifecycle model and single-flight host guards.
7. Leave `wasm-nmt`, provider routing, route traces, and `anylang` integration unchanged.

Net recommendation:

- Migrate invocation, not architecture.
- Keep extension-owned lifecycle and policy.
- Use AI SDK providers for the actual model call path.

## Sources

Primary local sources:

- [apps/extension/src/lib/ai/dispatcher.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/lib/ai/dispatcher.ts)
- [apps/extension/src/lib/ai/types.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/lib/ai/types.ts)
- [apps/extension/src/lib/translation/providers/base.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/lib/translation/providers/base.ts)
- [apps/extension/src/lib/translation/provider-status.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/lib/translation/provider-status.ts)
- [apps/extension/src/lib/translation/router.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/lib/translation/router.ts)
- [apps/extension/src/lib/messaging/offscreen-handlers.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/lib/messaging/offscreen-handlers.ts)
- [apps/extension/src/lib/messaging/background-handlers.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/lib/messaging/background-handlers.ts)
- [apps/extension/src/lib/ai/providers/ollama.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/lib/ai/providers/ollama.ts)
- [apps/extension/src/lib/ai/providers/webllm.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/lib/ai/providers/webllm.ts)
- [apps/extension/src/lib/ai/runtime/webllm-runtime.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/lib/ai/runtime/webllm-runtime.ts)
- [apps/extension/src/lib/ai/runtime/webllm-offscreen-host.ts](/Users/zhangxueai/Projects/idea/translate/apps/extension/src/lib/ai/runtime/webllm-offscreen-host.ts)
- [apps/extension/package.json](/Users/zhangxueai/Projects/idea/translate/apps/extension/package.json)
- [pnpm-workspace.yaml](/Users/zhangxueai/Projects/idea/translate/pnpm-workspace.yaml)

Primary external sources:

- AI SDK overview: [vercel.com/docs/ai-sdk](https://vercel.com/docs/ai-sdk)
- AI SDK `customProvider` reference: [v5.ai-sdk.dev/docs/reference/ai-sdk-core/custom-provider](https://v5.ai-sdk.dev/docs/reference/ai-sdk-core/custom-provider)
- `ollama-ai-provider-v2` README: [github.com/nordwestt/ollama-ai-provider-v2](https://github.com/nordwestt/ollama-ai-provider-v2)
- `ollama-ai-provider-v2` npm metadata: [npmjs.com/package/ollama-ai-provider-v2](https://www.npmjs.com/package/ollama-ai-provider-v2)
- WebLLM official repo docs for Web Worker and Service Worker ownership: [github.com/mlc-ai/web-llm](https://github.com/mlc-ai/web-llm)
- Browser AI docs: [browser-ai.dev/docs](https://www.browser-ai.dev/docs)
- Browser AI `useChat` integration example showing AI SDK model ownership and availability/session APIs: [browser-ai.dev/docs/ai-sdk-v6/core/usechat-integration](https://www.browser-ai.dev/docs/ai-sdk-v6/core/usechat-integration)
- AI SDK npm metadata showing current published major state: [npmjs.com/package/ai](https://www.npmjs.com/package/ai)

## Research Verdict

Phase 14 should be implemented as a narrow adapter migration:

- Ollama: straightforward, high-confidence AI SDK provider swap.
- WebLLM: high-confidence architectural direction, medium-confidence package/API surface until published Browser AI package compatibility is verified at implementation time.
- Non-LLM fallbacks: preserve unchanged.

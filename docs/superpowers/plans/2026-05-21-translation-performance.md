# Translation Performance Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Reduce page translation latency by batching AI provider calls, removing duplicated fallback work, and lowering DOM/storage overhead in the extension translation path.

**Architecture:** Keep the existing native-first/fallback-provider boundaries intact. Optimize inside the current translation pipeline: content script owns DOM work, background owns tab/session orchestration, execution providers own model/HTTP/offscreen calls. Start with behavior-preserving tests, then implement each optimization as a narrow slice.

**Tech Stack:** WXT, TypeScript, Svelte 5, Vitest through Vite+ (`vp`), `domtranslator`, AI SDK, browser runtime messaging, Chrome offscreen documents.

---

## File Structure

- Modify `apps/extension/src/lib/domains/ai/types.ts`
  - Add AI batch translation input/result types.
  - Add optional `translateBatch()` to `AiProvider`.
- Create `apps/extension/src/lib/domains/ai/translation-batch.ts`
  - Own prompt construction, JSON parsing, and single-call fallback for AI batch translation.
- Create `apps/extension/src/lib/domains/ai/__tests__/translation-batch.test.ts`
  - Cover JSON parsing, order preservation, malformed output fallback, and empty input.
- Modify `apps/extension/src/lib/domains/ai/providers/ollama.ts`
  - Implement `translateBatch()` with one `generate()` call plus parser fallback.
- Modify `apps/extension/src/lib/domains/ai/providers/webllm.ts`
  - Implement `translateBatch()` through the existing offscreen `generate` path.
- Modify `apps/extension/src/lib/domains/ai/providers/lmstudio.ts`
  - Implement `translateBatch()` with one local OpenAI-compatible generation call.
- Modify `apps/extension/src/lib/domains/ai/providers/gateway.ts`
  - Implement `translateBatch()` with one gateway generation call.
- Modify `apps/extension/src/lib/support/execution-providers/catalog.ts`
  - Register `translate-batch` for AI providers and bridge `legacyProvider.translateBatch`.
- Modify `apps/extension/src/lib/domains/translation/execute-translation-texts.ts`
  - Keep current provider-batch dispatch, then benefit automatically once AI providers expose batch.
  - Replace per-text cache lookups with batch cache lookup in a later task.
- Modify `apps/extension/src/lib/domains/translation/cache.ts`
  - Add batch cache lookup API.
- Modify `apps/extension/src/lib/domains/translation/__tests__/cache.test.ts`
  - Cover batch cache hits/misses.
- Modify `apps/extension/src/lib/domains/translation/__tests__/execute-translation-texts.test.ts`
  - Verify cache lookup happens once per batch and AI batch is preferred over single-call loops.
- Modify `apps/extension/src/lib/platform/messaging/protocol/translation.ts`
  - Add local fallback payload fields for `skipRestore` and `resolvedCapability`.
- Modify `apps/extension/src/lib/platform/messaging/tab-language-runtime.ts`
  - Avoid duplicate restore and pass already resolved capability/source language to local fallback.
- Modify `apps/extension/src/lib/platform/messaging/background/translation.ts`
  - Avoid duplicate restore in direct fallback path.
- Modify `apps/extension/src/lib/platform/messaging/content-handlers.ts`
  - Reuse `resolvedCapability` when provided; only scan DOM when absent.
- Modify `apps/extension/src/lib/platform/messaging/__tests__/tab-language-runtime.test.ts`
  - Assert fallback route sends one restore and includes resolved capability.
- Modify `apps/extension/src/lib/platform/messaging/__tests__/content-handlers.test.ts`
  - Assert local fallback can skip restore and skip capability resolve.
- Modify `apps/extension/src/lib/domains/translation/dom/domtranslator-engine.ts`
  - Replace `queue.shift()` traversal with an index cursor.
  - Add a configurable initial batch size option if needed by tests.
- Modify `apps/extension/src/lib/domains/translation/dom/engine.ts`
  - Add `batchSize?: number` to `PageTranslationDomTranslateInput`.
- Modify `apps/extension/src/lib/domains/translation/apply-dom-translations.ts`
  - Thread `batchSize` through to the DOM engine.
- Modify `apps/extension/src/lib/domains/translation/dom/__tests__/domtranslator-engine.test.ts`
  - Cover traversal order and bounded `maxNodes` behavior after the queue change.
- Modify `apps/extension/src/entrypoints/page-language.content/index.ts`
  - Lazy-mount the progress overlay only when translation progress starts.
- Modify `apps/extension/src/entrypoints/page-language.content/ui/PageTranslationProgress.svelte`
  - Accept initial progress so the first progress event is not lost during lazy mount.
- Modify `apps/extension/src/entrypoints/page-language.content/ui/__tests__/floating-launcher-overlay.test.ts`
  - Update assertions from eager progress import to lazy progress import.
- Modify `apps/extension/src/entrypoints/page-language.content/ui/FloatingLauncher.svelte`
  - Debounce runtime-state reloads when `STORAGE_KEYS.state` changes.
- Modify `apps/extension/src/lib/domains/translation/router.ts`
  - Add a short-lived route inspection cache after the batch work is stable.
- Modify `apps/extension/src/lib/domains/translation/__tests__/router.test.ts`
  - Cover cached status reuse and policy/config invalidation.

---

### Task 1: Add AI Batch Translation Contract

**Files:**

- Modify: `apps/extension/src/lib/domains/ai/types.ts`
- Create: `apps/extension/src/lib/domains/ai/translation-batch.ts`
- Test: `apps/extension/src/lib/domains/ai/__tests__/translation-batch.test.ts`

- [ ] **Step 1: Write failing tests for parser and prompt helpers**

Create `apps/extension/src/lib/domains/ai/__tests__/translation-batch.test.ts`:

```ts
import { describe, expect, it, vi } from "vite-plus/test";
import {
  createAiBatchTranslationPrompt,
  parseAiBatchTranslationResponse,
  translateBatchWithFallback,
} from "../translation-batch";

describe("AI translation batch helpers", () => {
  it("creates an indexed JSON-only prompt", () => {
    const prompt = createAiBatchTranslationPrompt({
      sourceLang: "en",
      targetLang: "zh-CN",
      texts: ["Hello", "World"],
    });

    expect(prompt).toContain('"index":0');
    expect(prompt).toContain('"text":"Hello"');
    expect(prompt).toContain("Return a JSON object only");
  });

  it("parses JSON object responses while preserving input order", () => {
    const parsed = parseAiBatchTranslationResponse(
      '{"translations":[{"index":1,"text":"世界"},{"index":0,"text":"你好"}]}',
      ["Hello", "World"],
    );

    expect(parsed).toEqual(["你好", "世界"]);
  });

  it("returns null when the response cannot satisfy every input", () => {
    expect(
      parseAiBatchTranslationResponse('{"translations":[{"index":0,"text":"你好"}]}', [
        "Hello",
        "World",
      ]),
    ).toBeNull();
  });

  it("falls back to single translation calls when batch output is malformed", async () => {
    const generateBatch = vi.fn(async () => "not json");
    const translateSingle = vi.fn(async (text: string) => `single:${text}`);

    const result = await translateBatchWithFallback(
      { sourceLang: "en", targetLang: "zh-CN", texts: ["Hello", "World"] },
      generateBatch,
      translateSingle,
    );

    expect(result).toEqual(["single:Hello", "single:World"]);
    expect(generateBatch).toHaveBeenCalledOnce();
    expect(translateSingle).toHaveBeenCalledTimes(2);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run:

```bash
vp run extension#test -- src/lib/domains/ai/__tests__/translation-batch.test.ts
```

Expected: FAIL because `../translation-batch` does not exist.

- [ ] **Step 3: Add batch types and helper implementation**

Add to `apps/extension/src/lib/domains/ai/types.ts` near the existing `AiTranslateInput` types:

```ts
export interface AiTranslateBatchInput {
  sourceLang?: string;
  targetLang: string;
  texts: string[];
  model?: string;
  baseUrl?: string;
  headers?: Record<string, string>;
  transport?: TranslationTransport;
  currentHost?: TranslationExecutionHost;
  timeoutMs?: number | false;
}

export interface AiTranslateBatchResult {
  texts: string[];
  providerId: AiProviderId;
  model?: string;
}
```

Add to `AiProvider`:

```ts
translateBatch?(input: AiTranslateBatchInput): Promise<AiTranslateBatchResult>;
```

Create `apps/extension/src/lib/domains/ai/translation-batch.ts`:

```ts
import type { AiTranslateBatchInput } from "~/lib/domains/ai/types";

interface IndexedTranslation {
  index?: unknown;
  text?: unknown;
}

interface BatchTranslationPayload {
  translations?: IndexedTranslation[];
}

export function createAiBatchTranslationPrompt(input: AiTranslateBatchInput): string {
  const sourceLine = input.sourceLang
    ? `Source language: ${input.sourceLang}`
    : "Source language: auto";
  const items = input.texts.map((text, index) => ({ index, text }));

  return [
    "Return a JSON object only with this shape:",
    '{"translations":[{"index":0,"text":"translated text"}]}',
    "Translate each item independently. Preserve each index exactly.",
    sourceLine,
    `Target language: ${input.targetLang}`,
    JSON.stringify({ items }),
  ].join("\n");
}

export function parseAiBatchTranslationResponse(
  rawText: string,
  sourceTexts: readonly string[],
): string[] | null {
  let payload: BatchTranslationPayload;
  try {
    payload = JSON.parse(rawText.trim()) as BatchTranslationPayload;
  } catch {
    return null;
  }

  if (!Array.isArray(payload.translations)) {
    return null;
  }

  const translated = new Array<string>(sourceTexts.length);
  for (const entry of payload.translations) {
    if (typeof entry.index !== "number" || typeof entry.text !== "string") {
      return null;
    }
    if (!Number.isInteger(entry.index) || entry.index < 0 || entry.index >= sourceTexts.length) {
      return null;
    }
    translated[entry.index] = entry.text;
  }

  return translated.every((value) => typeof value === "string") ? translated : null;
}

export async function translateBatchWithFallback(
  input: AiTranslateBatchInput,
  generateBatch: (prompt: string) => Promise<string>,
  translateSingle: (text: string) => Promise<string>,
): Promise<string[]> {
  if (input.texts.length === 0) {
    return [];
  }

  const rawBatch = await generateBatch(createAiBatchTranslationPrompt(input));
  const parsed = parseAiBatchTranslationResponse(rawBatch, input.texts);
  if (parsed) {
    return parsed;
  }

  const translated: string[] = [];
  for (const text of input.texts) {
    translated.push(await translateSingle(text));
  }
  return translated;
}
```

- [ ] **Step 4: Run helper tests**

Run:

```bash
vp run extension#test -- src/lib/domains/ai/__tests__/translation-batch.test.ts
```

Expected: PASS.

---

### Task 2: Wire AI Providers Into Provider-Batch Execution

**Files:**

- Modify: `apps/extension/src/lib/domains/ai/providers/ollama.ts`
- Modify: `apps/extension/src/lib/domains/ai/providers/webllm.ts`
- Modify: `apps/extension/src/lib/domains/ai/providers/lmstudio.ts`
- Modify: `apps/extension/src/lib/domains/ai/providers/gateway.ts`
- Modify: `apps/extension/src/lib/support/execution-providers/catalog.ts`
- Test: `apps/extension/src/lib/domains/translation/__tests__/execute-translation-texts.test.ts`

- [ ] **Step 1: Write failing execution test that AI providers use batch**

In `apps/extension/src/lib/domains/translation/__tests__/execute-translation-texts.test.ts`, add a case beside the existing provider batch cases:

```ts
it("uses provider batch translation when the selected AI provider exposes translateBatch", async () => {
  const translateBatch = vi.fn(async ({ texts }: { texts: string[] }) =>
    texts.map((text) => `batch:${text}`),
  );
  mocks.getTranslationProviderById.mockReturnValue({
    id: "ollama",
    kind: "local-server",
    meta: { label: "Ollama", transport: "http-api" },
    translate: vi.fn(),
    translateBatch,
  });

  const result = await executeTranslationTexts(createRoutePlan("ollama"), ["Hello", "World"], {
    url: "https://example.test/page",
    enabled: false,
    maxEntries: 200,
  });

  expect(translateBatch).toHaveBeenCalledTimes(1);
  expect(result.executionMode).toBe("provider-batch");
  expect([...result.translations.entries()]).toEqual([
    ["Hello", "batch:Hello"],
    ["World", "batch:World"],
  ]);
});
```

- [ ] **Step 2: Run the focused test**

Run:

```bash
vp run extension#test -- src/lib/domains/translation/__tests__/execute-translation-texts.test.ts
```

Expected: FAIL until the mocks/helpers match the new provider capability shape.

- [ ] **Step 3: Implement provider batch methods**

For `ollama.ts`, add imports:

```ts
import {
  createAiBatchTranslationPrompt,
  translateBatchWithFallback,
} from "~/lib/domains/ai/translation-batch";
```

Add this method to `ollamaAiProvider`:

```ts
async translateBatch(input) {
  const resultTexts = await translateBatchWithFallback(
    input,
    async (prompt) => {
      const generated = await this.generate({
        system: "You are a translation engine. Return only valid JSON.",
        prompt,
        model: input.model,
        baseUrl: input.baseUrl,
        transport: input.transport,
        currentHost: input.currentHost,
        generation: {
          kind: "translation",
          temperature: 0,
          responseFormat: { type: "json_object", schemaName: "translation_batch" },
        },
      });
      return generated.text;
    },
    async (text) =>
      (
        await this.translate({
          sourceLang: input.sourceLang,
          targetLang: input.targetLang,
          text,
          model: input.model,
          baseUrl: input.baseUrl,
          transport: input.transport,
          currentHost: input.currentHost,
        })
      ).text,
  );

  return {
    texts: resultTexts,
    providerId: "ollama",
    model: input.model,
  };
}
```

Use the same pattern for `webllm.ts`, `lmstudio.ts`, and `gateway.ts`, changing only `providerId` and existing provider-specific `generate()` call options. Remove unused `createAiBatchTranslationPrompt` import if the helper call only needs `translateBatchWithFallback`.

- [ ] **Step 4: Bridge `translateBatch` in execution provider catalog**

In `apps/extension/src/lib/support/execution-providers/catalog.ts`, add `"translate-batch"` to AI provider capabilities:

```ts
executionCapabilities: ["translate-text", "translate-batch", "generate-text", "structured-detect"],
```

In `createAiExecutionProvider()`, add:

```ts
async translateBatch(request, context) {
  const legacyProvider = await loadProvider();
  if (!legacyProvider.translateBatch) {
    throw new Error(`${definition.meta.label} does not implement batch translation.`);
  }

  const result = await legacyProvider.translateBatch({
    sourceLang: request.sourceLanguage,
    targetLang: request.targetLanguage,
    texts: request.texts,
    model: context?.model,
    baseUrl: context?.baseUrl,
    transport: context?.transport,
    currentHost: context?.currentHost,
  });

  return result.texts;
}
```

- [ ] **Step 5: Run focused tests**

Run:

```bash
vp run extension#test -- src/lib/domains/ai/__tests__/translation-batch.test.ts src/lib/domains/translation/__tests__/execute-translation-texts.test.ts
```

Expected: PASS.

---

### Task 3: Remove Duplicate Restore And Capability Scans

**Files:**

- Modify: `apps/extension/src/lib/platform/messaging/protocol/translation.ts`
- Modify: `apps/extension/src/lib/platform/messaging/tab-language-runtime.ts`
- Modify: `apps/extension/src/lib/platform/messaging/background/translation.ts`
- Modify: `apps/extension/src/lib/platform/messaging/content-handlers.ts`
- Test: `apps/extension/src/lib/platform/messaging/__tests__/tab-language-runtime.test.ts`
- Test: `apps/extension/src/lib/platform/messaging/__tests__/content-handlers.test.ts`

- [ ] **Step 1: Add tests for one restore and capability reuse**

In `tab-language-runtime.test.ts`, add:

```ts
it("passes resolved capability to fallback local translation without restoring twice", async () => {
  mocks.getSettings.mockResolvedValue({
    ...createSettings(),
    nativeFirst: false,
  });
  mocks.sendTabMessage
    .mockResolvedValueOnce({
      ok: true,
      data: {
        capability: {
          pageLang: "en",
          supportedLanguages: [],
          confidence: 0.8,
          switchMode: "unknown",
        },
        entries: [],
      },
    })
    .mockResolvedValueOnce({ ok: true, data: { restored: false } })
    .mockResolvedValueOnce({
      ok: true,
      data: {
        status: "fallback",
        capability: {
          pageLang: "zh-CN",
          supportedLanguages: [],
          confidence: 0.8,
          switchMode: "unknown",
        },
        entries: [],
        translationResult: {
          status: "success",
          provider: "ollama",
          translatedNodes: 2,
          mutations: [],
        },
      },
    });

  await switchLanguageForTab({ tabId: 12, url: "https://example.test" }, "zh-CN");

  expect(mocks.sendTabMessage).toHaveBeenCalledWith(
    12,
    expect.objectContaining({ type: "translation.restore.local" }),
  );
  expect(mocks.sendTabMessage).toHaveBeenCalledWith(
    12,
    expect.objectContaining({
      type: "translation.fallback.local",
      payload: expect.objectContaining({
        skipRestore: true,
        resolvedCapability: expect.objectContaining({ pageLang: "en" }),
      }),
    }),
  );
});
```

In `content-handlers.test.ts`, add:

```ts
it("skips local restore and capability resolve when fallback payload already has capability", async () => {
  registerContentHandlers();
  await dispatchRuntimeMessage({
    type: "translation.fallback.local",
    payload: {
      targetLanguage: "zh-CN",
      sourceLanguage: "en",
      skipRestore: true,
      resolvedCapability: {
        pageLang: "en",
        supportedLanguages: [],
        confidence: 0.8,
        switchMode: "unknown",
      },
    },
  });

  expect(mocks.resolveSiteLanguageCapability).not.toHaveBeenCalled();
  expect(mocks.runTranslationPipeline).toHaveBeenCalledWith(
    expect.objectContaining({ targetLanguage: "zh-CN", sourceLanguage: "en" }),
    document,
    expect.any(Object),
  );
});
```

- [ ] **Step 2: Run the focused messaging tests**

Run:

```bash
vp run extension#test -- src/lib/platform/messaging/__tests__/tab-language-runtime.test.ts src/lib/platform/messaging/__tests__/content-handlers.test.ts
```

Expected: FAIL because protocol fields and logic do not exist yet.

- [ ] **Step 3: Extend local fallback payload**

In `protocol/translation.ts`, define:

```ts
import type { SiteLanguageCapability } from "~/lib/domains/language/types";

export interface TranslationFallbackLocalPayload extends TranslationRequest {
  skipRestore?: boolean;
  resolvedCapability?: SiteLanguageCapability;
}
```

Then change `TranslationFallbackLocalMessage`:

```ts
export interface TranslationFallbackLocalMessage {
  type: "translation.fallback.local";
  payload: TranslationFallbackLocalPayload;
}
```

- [ ] **Step 4: Pass capability and `skipRestore` from background/tab orchestration**

In `tab-language-runtime.ts`, change `fallbackInTab()` to accept a third options object:

```ts
async function fallbackInTab(
  target: TargetTabContext,
  targetLanguage: string,
  sourceLanguage?: string,
  options: {
    resolvedCapability?: LanguageResolvePayload["capability"];
    skipRestore?: boolean;
  } = {},
): Promise<TranslationFallbackResponse["data"]> {
  await markFallbackTranslationRestoring(target);
  if (!options.skipRestore) {
    await restoreFallbackInTab(target);
  }
  const response = await sendTabMessage(target.tabId, {
    type: "translation.fallback.local",
    payload: {
      targetLanguage,
      sourceLanguage,
      skipRestore: options.skipRestore,
      resolvedCapability: options.resolvedCapability,
    },
  });
  // keep existing response handling
}
```

Call it with:

```ts
await fallbackInTab(target, targetLanguage, languagePreference.sourceLanguage, {
  resolvedCapability: resolvedPage.capability,
  skipRestore: true,
});
```

For the native-failure path, pass `nativeResult.capability` as `resolvedCapability` and `skipRestore: true`.

In `background/translation.ts`, pass `skipRestore: true` after the existing `restoreInTab(tabId)` call.

- [ ] **Step 5: Reuse capability in content handler**

In `content-handlers.ts`, inside `translation.fallback.local`:

```ts
if (!message.payload.skipRestore) {
  await restoreActiveTranslationSession();
}
const settings = await getSettings();
const capability =
  message.payload.resolvedCapability ??
  (await resolveSiteLanguageCapability(document, window.location.href, {
    useRecipeCache: settings.recipeCacheEnabled,
    settings,
  }));
```

Keep the existing `resolveLanguagePreference()` call with this capability.

- [ ] **Step 6: Run focused tests**

Run:

```bash
vp run extension#test -- src/lib/platform/messaging/__tests__/tab-language-runtime.test.ts src/lib/platform/messaging/__tests__/content-handlers.test.ts
```

Expected: PASS.

---

### Task 4: Batch Translation Cache Reads

**Files:**

- Modify: `apps/extension/src/lib/domains/translation/cache.ts`
- Modify: `apps/extension/src/lib/domains/translation/execute-translation-texts.ts`
- Test: `apps/extension/src/lib/domains/translation/__tests__/cache.test.ts`
- Test: `apps/extension/src/lib/domains/translation/__tests__/execute-translation-texts.test.ts`

- [ ] **Step 1: Add failing cache batch tests**

In `cache.test.ts`, add:

```ts
it("looks up translation cache entries in one hydrated batch", async () => {
  await setCachedTranslationResults(
    [
      {
        url: "https://example.test/docs/page",
        text: "Hello",
        targetLanguage: "zh-CN",
        providerId: "ollama",
        providerVariant: "http-api|model=qwen",
        translatedText: "你好",
      },
    ],
    200,
  );

  const results = await getCachedTranslationResults([
    {
      url: "https://example.test/docs/page",
      text: "Hello",
      targetLanguage: "zh-CN",
      providerId: "ollama",
      providerVariant: "http-api|model=qwen",
    },
    {
      url: "https://example.test/docs/page",
      text: "World",
      targetLanguage: "zh-CN",
      providerId: "ollama",
      providerVariant: "http-api|model=qwen",
    },
  ]);

  expect(results[0]?.hit).toBe(true);
  expect(results[0]?.entry?.translatedText).toBe("你好");
  expect(results[1]?.hit).toBe(false);
});
```

- [ ] **Step 2: Add batch lookup implementation**

In `cache.ts`, add:

```ts
export interface TranslationCacheLookupInput {
  url: string;
  text: string;
  targetLanguage: string;
  providerId: string;
  providerVariant: string;
}

export async function getCachedTranslationResults(
  inputs: readonly TranslationCacheLookupInput[],
): Promise<TranslationCacheLookupResult[]> {
  await hydrateTranslationCache();

  return inputs.map((input) => {
    const key = createTranslationCacheKey(
      input.url,
      input.text,
      input.targetLanguage,
      input.providerId,
      input.providerVariant,
    );
    const entry = translationCache.get(key);
    if (!entry || !isFreshEntry(entry)) {
      translationCache.delete(key);
      incrementMetric("cache.translation.miss", 1);
      return { hit: false, entry: null };
    }

    incrementMetric("cache.translation.hit", 1);
    return { hit: true, entry };
  });
}
```

Refactor `getCachedTranslationResult()` to call the batch function with one item.

- [ ] **Step 3: Use batch lookup in execution**

In `execute-translation-texts.ts`, replace the per-text await loop with:

```ts
const cachedResults = cacheContext.enabled
  ? await getCachedTranslationResults(
      uniqueTexts.map((originalText) => ({
        url: cacheContext.url,
        text: originalText,
        targetLanguage: plan.request.targetLanguage,
        providerId: candidate.providerId,
        providerVariant: candidate.providerVariant,
      })),
    )
  : [];

for (const [index, originalText] of uniqueTexts.entries()) {
  const cached = cachedResults[index];
  if (cached?.hit && cached.entry) {
    translations.set(originalText, cached.entry.translatedText);
    cacheHits += 1;
  } else {
    cacheMisses += 1;
  }
}
```

- [ ] **Step 4: Run cache and execution tests**

Run:

```bash
vp run extension#test -- src/lib/domains/translation/__tests__/cache.test.ts src/lib/domains/translation/__tests__/execute-translation-texts.test.ts
```

Expected: PASS.

---

### Task 5: Optimize DOM Traversal And Initial Batch Scheduling

**Files:**

- Modify: `apps/extension/src/lib/domains/translation/dom/engine.ts`
- Modify: `apps/extension/src/lib/domains/translation/dom/domtranslator-engine.ts`
- Modify: `apps/extension/src/lib/domains/translation/apply-dom-translations.ts`
- Test: `apps/extension/src/lib/domains/translation/dom/__tests__/domtranslator-engine.test.ts`

- [ ] **Step 1: Add traversal regression tests**

In `domtranslator-engine.test.ts`, add:

```ts
it("preserves breadth-first candidate order while avoiding queue shift traversal", async () => {
  document.body.innerHTML = `
    <main>
      <section><p>First visible paragraph</p><p>Second visible paragraph</p></section>
      <aside title="Sidebar title">Aside text</aside>
    </main>
  `;

  const batches: string[][] = [];
  const result = await createDomTranslatorEngine().translate({
    root: document.body,
    batchSize: 2,
    resolveTranslations: async (texts) => {
      batches.push(texts);
      return new Map(texts.map((text) => [text, `zh:${text}`]));
    },
  });

  expect(result.translatedNodes).toBeGreaterThan(0);
  expect(batches[0]).toEqual(["First visible paragraph", "Second visible paragraph"]);
});
```

- [ ] **Step 2: Add `batchSize` to DOM engine types**

In `engine.ts`:

```ts
batchSize?: number;
```

In `apply-dom-translations.ts`, thread the option:

```ts
batchSize: options.batchSize,
```

- [ ] **Step 3: Replace `queue.shift()` with an index cursor**

In `domtranslator-engine.ts`, replace `collectTranslatableNodes()` traversal with:

```ts
const queue: Node[] = [root];
const result: Node[] = [];
let cursor = 0;

while (cursor < queue.length && (maxNodes === undefined || result.length < maxNodes)) {
  const current = queue[cursor];
  cursor += 1;
  if (!current) {
    break;
  }

  if (current instanceof Element) {
    for (let index = 0; index < current.attributes.length; index += 1) {
      const attribute = current.attributes.item(index);
      if (!attribute) {
        continue;
      }
      if (maxNodes !== undefined && result.length >= maxNodes) {
        break;
      }
      if (filter(attribute)) {
        result.push(attribute);
      }
    }

    for (let index = 0; index < current.childNodes.length; index += 1) {
      const child = current.childNodes.item(index);
      if (child) {
        queue.push(child);
      }
    }
    continue;
  }

  if ((isTextNode(current) || isAttributeNode(current)) && filter(current)) {
    result.push(current);
  }
}
```

Use `input.batchSize ?? DEFAULT_TRANSLATION_BATCH_SIZE` when constructing `ViewportPriorityBatchScheduler`.

- [ ] **Step 4: Run DOM tests**

Run:

```bash
vp run extension#test -- src/lib/domains/translation/dom/__tests__/domtranslator-engine.test.ts
```

Expected: PASS.

---

### Task 6: Lazy-Mount Progress UI And Debounce Runtime State Reloads

**Files:**

- Modify: `apps/extension/src/entrypoints/page-language.content/index.ts`
- Modify: `apps/extension/src/entrypoints/page-language.content/ui/PageTranslationProgress.svelte`
- Modify: `apps/extension/src/entrypoints/page-language.content/ui/FloatingLauncher.svelte`
- Test: `apps/extension/src/entrypoints/page-language.content/ui/__tests__/floating-launcher-overlay.test.ts`

- [ ] **Step 1: Update overlay test for lazy progress mounting**

In `floating-launcher-overlay.test.ts`, replace the eager import assertion with:

```ts
expect(contentScriptSource).toContain('import("./ui/PageTranslationProgress.svelte")');
expect(contentScriptSource).toContain("mountProgressUi");
expect(contentScriptSource).not.toContain(
  "await ensureProgressUiComponent();\\n    progressUi.mount();",
);
```

- [ ] **Step 2: Add initial progress prop**

In `PageTranslationProgress.svelte`:

```ts
interface Props {
  initialProgress?: TranslationProgress | null;
}

let { initialProgress = null }: Props = $props();
let translationProgress = $state<TranslationProgress | null>(initialProgress);
```

- [ ] **Step 3: Lazy mount from content script**

In `index.ts`, import `subscribeLanguageStatus`:

```ts
import {
  registerContentHandlers,
  subscribeLanguageStatus,
} from "~/lib/platform/messaging/content-handlers";
```

Replace the eager progress mount with a helper:

```ts
async function mountProgressUi(initialProgress?: TranslationProgress): Promise<void> {
  if (progressMounted) {
    return;
  }

  await ensureProgressUiComponent();
  progressUi.mount({ initialProgress });
  progressMounted = true;
}
```

Subscribe after UI setup:

```ts
const unsubscribeProgressLazyMount = subscribeLanguageStatus((payload) => {
  if (payload.translationProgress) {
    void mountProgressUi(payload.translationProgress);
  }
});
```

Remove the startup lines that eagerly call `ensureProgressUiComponent()` and `progressUi.mount()`. In `ctx.onInvalidated()`, call `unsubscribeProgressLazyMount()`.

- [ ] **Step 4: Debounce runtime state reload in FloatingLauncher**

In `FloatingLauncher.svelte`, add:

```ts
let runtimeStateReloadTimer: ReturnType<typeof setTimeout> | null = null;

function scheduleRuntimeStateReload(): void {
  if (runtimeStateReloadTimer) {
    clearTimeout(runtimeStateReloadTimer);
  }

  runtimeStateReloadTimer = setTimeout(() => {
    runtimeStateReloadTimer = null;
    void loadWebLlmState();
    void loadWasmNmtState();
  }, 100);
}
```

Change the storage handler:

```ts
if (STORAGE_KEYS.state in changes) {
  scheduleRuntimeStateReload();
}
```

In cleanup:

```ts
if (runtimeStateReloadTimer) {
  clearTimeout(runtimeStateReloadTimer);
}
```

- [ ] **Step 5: Run Svelte autofixer and overlay test**

Run:

```bash
npx @sveltejs/mcp svelte-autofixer /Users/zhangxueai/Projects/idea/translate/apps/extension/src/entrypoints/page-language.content/ui/PageTranslationProgress.svelte --svelte-version 5
npx @sveltejs/mcp svelte-autofixer /Users/zhangxueai/Projects/idea/translate/apps/extension/src/entrypoints/page-language.content/ui/FloatingLauncher.svelte --svelte-version 5
vp run extension#test -- src/entrypoints/page-language.content/ui/__tests__/floating-launcher-overlay.test.ts
```

Expected: autofixer reports no blocking issue; test PASS.

---

### Task 7: Add Short-Lived Route Inspection Cache

**Files:**

- Modify: `apps/extension/src/lib/domains/translation/router.ts`
- Test: `apps/extension/src/lib/domains/translation/__tests__/router.test.ts`

- [ ] **Step 1: Add route cache tests**

In `router.test.ts`, add:

```ts
it("reuses provider inspection briefly for the same provider and language pair", async () => {
  const input = { sourceLanguage: "en", targetLanguage: "zh-CN" };

  await inspectTranslationProviderCandidate("ollama", input, { settings: createReadySettings() });
  await inspectTranslationProviderCandidate("ollama", input, { settings: createReadySettings() });

  expect(mocks.getManagedTranslationProviderStatus).toHaveBeenCalledTimes(1);
});

it("does not reuse inspection when model or base URL changes", async () => {
  const input = { sourceLanguage: "en", targetLanguage: "zh-CN" };

  await inspectTranslationProviderCandidate("ollama", input, {
    settings: createReadySettings({ model: "model-a" }),
  });
  await inspectTranslationProviderCandidate("ollama", input, {
    settings: createReadySettings({ model: "model-b" }),
  });

  expect(mocks.getManagedTranslationProviderStatus).toHaveBeenCalledTimes(2);
});
```

- [ ] **Step 2: Add cache key and TTL**

In `router.ts` near module constants:

```ts
const PROVIDER_INSPECTION_CACHE_TTL_MS = 2_000;
const providerInspectionCache = new Map<
  string,
  { createdAt: number; evaluation: ProviderCandidateEvaluation }
>();

function createProviderInspectionCacheKey(
  providerId: TranslationProviderId,
  input: TranslationRequest,
  context: TranslationProviderContext,
): string {
  return [
    providerId,
    input.sourceLanguage ?? "auto",
    input.targetLanguage,
    context.transport ?? "",
    context.baseUrl ?? "",
    context.model ?? "",
    context.registryUrl ?? "",
    String(context.enabled),
  ].join("::");
}
```

Wrap `evaluateProviderCandidate()` internals:

```ts
const cacheKey = createProviderInspectionCacheKey(providerId, input, evaluationContext);
const cached = providerInspectionCache.get(cacheKey);
if (cached && Date.now() - cached.createdAt <= PROVIDER_INSPECTION_CACHE_TTL_MS) {
  return {
    ...cached.evaluation,
    context: { ...cached.evaluation.context },
  };
}

// existing status/pair support work

providerInspectionCache.set(cacheKey, {
  createdAt: Date.now(),
  evaluation,
});
return evaluation;
```

- [ ] **Step 3: Run router tests**

Run:

```bash
vp run extension#test -- src/lib/domains/translation/__tests__/router.test.ts
```

Expected: PASS.

---

### Task 8: Full Validation

**Files:**

- No source changes.

- [ ] **Step 1: Run focused translation and messaging suites**

Run:

```bash
vp run extension#test -- src/lib/domains/ai/__tests__/translation-batch.test.ts src/lib/domains/translation/__tests__/execute-translation-texts.test.ts src/lib/domains/translation/__tests__/cache.test.ts src/lib/domains/translation/dom/__tests__/domtranslator-engine.test.ts src/lib/platform/messaging/__tests__/tab-language-runtime.test.ts src/lib/platform/messaging/__tests__/content-handlers.test.ts src/lib/domains/translation/__tests__/router.test.ts
```

Expected: PASS.

- [ ] **Step 2: Run extension check**

Run:

```bash
vp run extension#check
```

Expected: PASS.

- [ ] **Step 3: Run extension build**

Run:

```bash
vp run extension#build
```

Expected: PASS.

- [ ] **Step 4: Inspect changed files**

Run:

```bash
git diff --stat
git diff --check
```

Expected: `git diff --check` prints no whitespace errors.

---

## Implementation Order

1. Task 1 and Task 2 first. This should produce the largest user-visible latency reduction because page text nodes stop becoming many serial LLM calls.
2. Task 3 next. This removes avoidable restore and DOM capability detection work in every fallback route.
3. Task 4 next. This reduces translation-cache I/O overhead without changing provider behavior.
4. Task 5 next. This improves large-page DOM traversal while preserving existing lazy/persistent semantics.
5. Task 6 next. This reduces content-script startup and storage-change churn.
6. Task 7 last. Route status caching is useful, but it is riskier because provider readiness can change; keep the TTL short and tests explicit.
7. Task 8 after every major task group, and always before claiming completion.

## Self-Review

- Spec coverage: The plan covers AI batch execution, duplicate fallback work, DOM traversal, translation cache batching, UI lazy mount, runtime state debounce, and route inspection reuse.
- Placeholder scan: No `TBD`/`TODO`/`implement later` placeholders remain in the task steps.
- Type consistency: New AI batch types flow from `AiProvider` to `catalog.ts`, then through the existing `ExecutionProvider.translateBatch` path into `execute-translation-texts.ts`.

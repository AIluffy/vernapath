import type { TranslationProvider } from "~/lib/domains/translation-runtime/index.js";
import { gatewayAiProvider } from "~/lib/domains/ai/providers/gateway";
import { lmStudioAiProvider } from "~/lib/domains/ai/providers/lmstudio";
import { deeplTranslationProvider } from "~/lib/domains/translation/providers/anylang/deepl";
import { FREE_ANYLANG_TRANSLATION_PROVIDERS } from "~/lib/domains/translation/providers/anylang/free";
import { libretranslateTranslationProvider } from "~/lib/domains/translation/providers/anylang/libretranslate";
import { microsoftTranslationProvider } from "~/lib/domains/translation/providers/anylang/microsoft";
import type { ExecutionProvider, ExecutionProviderStatus } from "./types";
import { createAiProviderExecutionAdapter } from "./ai-provider-execution-adapter";
import { getExecutionProviderDefinition, type ExecutionProviderDefinition } from "./definitions";

type OllamaProviderModule = typeof import("~/lib/domains/ai/providers/ollama");
type WasmNmtProviderModule = typeof import("~/lib/domains/translation/providers/wasm-nmt");
type WebLlmProviderModule = typeof import("~/lib/domains/ai/providers/webllm");

let ollamaProviderModulePromise: Promise<OllamaProviderModule> | undefined;
let wasmNmtProviderModulePromise: Promise<WasmNmtProviderModule> | undefined;
let webLlmProviderModulePromise: Promise<WebLlmProviderModule> | undefined;

async function loadOllamaAiProvider() {
  ollamaProviderModulePromise ??= import("~/lib/domains/ai/providers/ollama").catch(
    (error: unknown) => {
      ollamaProviderModulePromise = undefined;
      throw error;
    },
  );
  const { ollamaAiProvider } = await ollamaProviderModulePromise;
  return ollamaAiProvider;
}

async function loadWasmNmtTranslationProvider(): Promise<ExecutionProvider> {
  wasmNmtProviderModulePromise ??= import("~/lib/domains/translation/providers/wasm-nmt").catch(
    (error: unknown) => {
      wasmNmtProviderModulePromise = undefined;
      throw error;
    },
  );
  const { wasmNmtTranslationProvider } = await wasmNmtProviderModulePromise;
  return wasmNmtTranslationProvider;
}

async function loadWebLlmAiProvider() {
  webLlmProviderModulePromise ??= import("~/lib/domains/ai/providers/webllm").catch(
    (error: unknown) => {
      webLlmProviderModulePromise = undefined;
      throw error;
    },
  );
  const { webLlmAiProvider } = await webLlmProviderModulePromise;
  return webLlmAiProvider;
}

function requireExecutionProviderDefinition(providerId: string): ExecutionProviderDefinition {
  const definition = getExecutionProviderDefinition(providerId);
  if (!definition) {
    throw new Error(`Missing execution provider definition for ${providerId}.`);
  }

  return definition;
}

function mergeExecutionProviderStatusDefinition(
  definition: ExecutionProviderDefinition,
  status: ExecutionProviderStatus,
): ExecutionProviderStatus {
  return {
    ...status,
    id: definition.id,
    kind: definition.kind,
    label: definition.meta.label,
    description: definition.meta.description,
    setupRequirements: status.setupRequirements ?? definition.meta.setupRequirements,
    supportedLanguagePairs: status.supportedLanguagePairs ?? definition.meta.supportedLanguagePairs,
    capabilities: status.capabilities ?? definition.meta.capabilities,
  };
}

function createTranslationExecutionProvider(
  provider: TranslationProvider,
  definition: ExecutionProviderDefinition,
): ExecutionProvider {
  if (provider.id !== definition.id) {
    throw new Error(
      `Execution provider definition ${definition.id} cannot be bound to translation provider ${provider.id}.`,
    );
  }

  const maybeManagedProvider = provider as Partial<ExecutionProvider>;

  return {
    id: definition.id,
    kind: definition.kind,
    meta: definition.meta,
    executionCapabilities: definition.executionCapabilities,
    async getStatus(context) {
      const status = await provider.getStatus(context);
      return mergeExecutionProviderStatusDefinition(definition, status as ExecutionProviderStatus);
    },
    initialize: maybeManagedProvider.initialize
      ? async (context) =>
          mergeExecutionProviderStatusDefinition(
            definition,
            await maybeManagedProvider.initialize!(context),
          )
      : undefined,
    warmup: maybeManagedProvider.warmup
      ? async (context) =>
          mergeExecutionProviderStatusDefinition(
            definition,
            await maybeManagedProvider.warmup!(context),
          )
      : undefined,
    supportsPair: provider.supportsPair?.bind(provider),
    translate: provider.translate?.bind(provider),
    translateBatch: provider.translateBatch?.bind(provider),
  };
}

function createLazyTranslationExecutionProvider(
  definition: ExecutionProviderDefinition,
  loadProvider: () => Promise<ExecutionProvider>,
): ExecutionProvider {
  return {
    id: definition.id,
    kind: definition.kind,
    meta: definition.meta,
    executionCapabilities: definition.executionCapabilities,
    async getStatus(context) {
      const status = await (await loadProvider()).getStatus(context);
      return mergeExecutionProviderStatusDefinition(definition, status);
    },
    async initialize(context) {
      const provider = await loadProvider();
      return mergeExecutionProviderStatusDefinition(
        definition,
        (await provider.initialize?.(context)) ?? (await provider.getStatus(context)),
      );
    },
    async warmup(context) {
      const provider = await loadProvider();
      return mergeExecutionProviderStatusDefinition(
        definition,
        (await provider.warmup?.(context)) ?? (await provider.getStatus(context)),
      );
    },
    async supportsPair(sourceLanguage, targetLanguage, context) {
      const provider = await loadProvider();
      return (
        (await provider.supportsPair?.(sourceLanguage, targetLanguage, context)) ?? {
          supported: true,
          reason: `${definition.meta.label} is treated as broadly capable when the provider is ready.`,
        }
      );
    },
    async translate(request, context) {
      const provider = await loadProvider();
      if (!provider.translate) {
        throw new Error(`${definition.meta.label} does not implement text translation.`);
      }

      return provider.translate(request, context);
    },
    async translateBatch(request, context) {
      const provider = await loadProvider();
      if (!provider.translateBatch) {
        throw new Error(`${definition.meta.label} does not implement batch translation.`);
      }

      return provider.translateBatch(request, context);
    },
  };
}

export const BUILTIN_EXECUTION_PROVIDERS: ExecutionProvider[] = [
  createAiProviderExecutionAdapter("ollama", loadOllamaAiProvider),
  createLazyTranslationExecutionProvider(
    requireExecutionProviderDefinition("wasm-nmt"),
    loadWasmNmtTranslationProvider,
  ),
  createAiProviderExecutionAdapter("webllm", loadWebLlmAiProvider),
  ...FREE_ANYLANG_TRANSLATION_PROVIDERS.map((provider) =>
    createTranslationExecutionProvider(provider, requireExecutionProviderDefinition(provider.id)),
  ),
  createTranslationExecutionProvider(
    microsoftTranslationProvider,
    requireExecutionProviderDefinition("microsoft-translator"),
  ),
  createTranslationExecutionProvider(
    deeplTranslationProvider,
    requireExecutionProviderDefinition("deepl"),
  ),
  createTranslationExecutionProvider(
    libretranslateTranslationProvider,
    requireExecutionProviderDefinition("libretranslate"),
  ),
  createAiProviderExecutionAdapter("lmstudio", async () => lmStudioAiProvider),
  createAiProviderExecutionAdapter("gateway", async () => gatewayAiProvider),
];

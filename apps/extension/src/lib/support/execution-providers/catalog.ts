import type { TranslationProvider } from "~/lib/domains/translation-runtime/index.js";
import type { AiProvider } from "~/lib/domains/ai/types";
import { gatewayAiProvider } from "~/lib/domains/ai/providers/gateway";
import { lmStudioAiProvider } from "~/lib/domains/ai/providers/lmstudio";
import { deeplTranslationProvider } from "~/lib/domains/translation/providers/anylang/deepl";
import { FREE_ANYLANG_TRANSLATION_PROVIDERS } from "~/lib/domains/translation/providers/anylang/free";
import { libretranslateTranslationProvider } from "~/lib/domains/translation/providers/anylang/libretranslate";
import { microsoftTranslationProvider } from "~/lib/domains/translation/providers/anylang/microsoft";
import type { ExecutionProvider, ExecutionProviderContext, ExecutionProviderStatus } from "./types";
import { toExecutionProviderStatusFromAiState } from "./ai-status";
import { getExecutionProviderDefinition, type ExecutionProviderDefinition } from "./definitions";

type LegacyAiProvider = AiProvider;

type OllamaProviderModule = typeof import("~/lib/domains/ai/providers/ollama");
type WasmNmtProviderModule = typeof import("~/lib/domains/translation/providers/wasm-nmt");
type WebLlmProviderModule = typeof import("~/lib/domains/ai/providers/webllm");

let ollamaProviderModulePromise: Promise<OllamaProviderModule> | undefined;
let wasmNmtProviderModulePromise: Promise<WasmNmtProviderModule> | undefined;
let webLlmProviderModulePromise: Promise<WebLlmProviderModule> | undefined;

async function loadOllamaAiProvider(): Promise<LegacyAiProvider> {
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

async function loadWebLlmAiProvider(): Promise<LegacyAiProvider> {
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

function createAiExecutionProvider(
  providerId: string,
  loadProvider: () => Promise<LegacyAiProvider>,
): ExecutionProvider {
  const definition = requireExecutionProviderDefinition(providerId);

  return {
    id: definition.id,
    kind: definition.kind,
    meta: definition.meta,
    executionCapabilities: definition.executionCapabilities,
    async getStatus(context?: ExecutionProviderContext) {
      const legacyProvider = await loadProvider();
      return toExecutionProviderStatusFromAiState(
        await legacyProvider.getStatus({
          model: context?.model,
          baseUrl: context?.baseUrl,
          contextWindow: context?.contextWindow,
          transport: context?.transport,
          currentHost: context?.currentHost,
        }),
      );
    },
    async initialize(context?: ExecutionProviderContext) {
      const legacyProvider = await loadProvider();
      if (legacyProvider.runTask) {
        return toExecutionProviderStatusFromAiState(
          await legacyProvider.runTask({
            task: "provider.initialize",
            model: context?.model,
            baseUrl: context?.baseUrl,
            contextWindow: context?.contextWindow,
            transport: context?.transport,
            currentHost: context?.currentHost,
          }),
        );
      }

      await legacyProvider.ensureReady?.({
        model: context?.model,
        baseUrl: context?.baseUrl,
        contextWindow: context?.contextWindow,
        transport: context?.transport,
        currentHost: context?.currentHost,
      });
      return this.getStatus(context);
    },
    async warmup(context?: ExecutionProviderContext) {
      const legacyProvider = await loadProvider();
      if (legacyProvider.runTask) {
        return toExecutionProviderStatusFromAiState(
          await legacyProvider.runTask({
            task: "provider.warmup",
            model: context?.model,
            baseUrl: context?.baseUrl,
            contextWindow: context?.contextWindow,
            transport: context?.transport,
            currentHost: context?.currentHost,
          }),
        );
      }

      await legacyProvider.ensureReady?.({
        model: context?.model,
        baseUrl: context?.baseUrl,
        contextWindow: context?.contextWindow,
        transport: context?.transport,
        currentHost: context?.currentHost,
      });
      return this.getStatus(context);
    },
    async supportsPair() {
      return {
        supported: true,
        reason: `${definition.meta.label} is treated as broadly capable when the provider is ready.`,
      };
    },
    async translate(request, context) {
      const legacyProvider = await loadProvider();
      const result = await legacyProvider.translate({
        sourceLang: request.sourceLanguage,
        targetLang: request.targetLanguage,
        text: request.text,
        model: context?.model,
        prompt: context?.prompt,
        baseUrl: context?.baseUrl,
        contextWindow: context?.contextWindow,
        transport: context?.transport,
        currentHost: context?.currentHost,
        timeoutMs: context?.timeoutMs,
      });

      return result.text;
    },
    translateBatch: definition.executionCapabilities.includes("translate-batch")
      ? async (request, context) => {
          const legacyProvider = await loadProvider();
          if (!legacyProvider.translateBatch) {
            throw new Error(`${definition.meta.label} does not implement batch translation.`);
          }

          const result = await legacyProvider.translateBatch({
            sourceLang: request.sourceLanguage,
            targetLang: request.targetLanguage,
            texts: request.texts,
            model: context?.model,
            prompt: context?.prompt,
            baseUrl: context?.baseUrl,
            contextWindow: context?.contextWindow,
            transport: context?.transport,
            currentHost: context?.currentHost,
            timeoutMs: context?.timeoutMs,
          });

          return result.texts;
        }
      : undefined,
    async generate(input, context) {
      const legacyProvider = await loadProvider();
      return legacyProvider.generate({
        ...input,
        model: input.model ?? context?.model,
        baseUrl: input.baseUrl ?? context?.baseUrl,
        contextWindow: input.contextWindow ?? context?.contextWindow,
        transport: input.transport ?? context?.transport,
        currentHost: input.currentHost ?? context?.currentHost,
        timeoutMs: input.timeoutMs ?? context?.timeoutMs,
      });
    },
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
  createAiExecutionProvider("ollama", loadOllamaAiProvider),
  createLazyTranslationExecutionProvider(
    requireExecutionProviderDefinition("wasm-nmt"),
    loadWasmNmtTranslationProvider,
  ),
  createAiExecutionProvider("webllm", loadWebLlmAiProvider),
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
  createAiExecutionProvider("lmstudio", async () => lmStudioAiProvider),
  createAiExecutionProvider("gateway", async () => gatewayAiProvider),
];

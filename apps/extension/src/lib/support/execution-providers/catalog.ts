import { createTranslationProviderMeta } from "~/lib/domains/translation-runtime/index.js";
import type { TranslationProvider } from "~/lib/domains/translation-runtime/index.js";
import type { AiProviderState } from "~/lib/domains/ai/types";
import { MOCK_TRANSLATION_ENABLED } from "~/lib/platform/runtime/feature-flags";
import { gatewayAiProvider } from "~/lib/domains/ai/providers/gateway";
import { lmStudioAiProvider } from "~/lib/domains/ai/providers/lmstudio";
import { mockAiProvider } from "~/lib/domains/ai/providers/mock";
import { ollamaAiProvider } from "~/lib/domains/ai/providers/ollama";
import {
  ensureWebLlmInitialized,
  generateWithWebLlmRuntime,
  getWebLlmProviderState,
  getWebLlmRuntimeMessage,
  translateWithWebLlmRuntime,
  warmupWebLlmRuntime,
} from "~/lib/domains/ai/runtime/webllm-runtime";
import { deeplTranslationProvider } from "~/lib/domains/translation/providers/anylang/deepl";
import { FREE_ANYLANG_TRANSLATION_PROVIDERS } from "~/lib/domains/translation/providers/anylang/free";
import { libretranslateTranslationProvider } from "~/lib/domains/translation/providers/anylang/libretranslate";
import { microsoftTranslationProvider } from "~/lib/domains/translation/providers/anylang/microsoft";
import { listBuiltinTranslationProviderDefinitions } from "~/lib/domains/translation/provider-definitions";
import type { StoredWebLlmRuntimeState } from "~/lib/domains/ai/types";
import type {
  ExecutionCapability,
  ExecutionProvider,
  ExecutionProviderContext,
  ExecutionProviderKind,
  ExecutionProviderStatus,
} from "./types";

type LegacyAiProvider = typeof ollamaAiProvider;

interface ExecutionProviderMetaDefinition {
  kind: ExecutionProviderKind;
  meta: ReturnType<typeof createTranslationProviderMeta>;
  executionCapabilities: readonly ExecutionCapability[];
}

async function loadWasmNmtTranslationProvider(): Promise<ExecutionProvider> {
  const { wasmNmtTranslationProvider } =
    await import("~/lib/domains/translation/providers/wasm-nmt");
  return wasmNmtTranslationProvider;
}

const AI_EXECUTION_PROVIDER_META: Record<string, ExecutionProviderMetaDefinition> = {
  mock: {
    kind: "mock",
    meta: createTranslationProviderMeta({
      id: "mock",
      label: "Mock Translation",
      description:
        "Simple local fallback that rewrites visible text so fallback behavior stays inspectable.",
      transport: "local-runtime",
      capabilities: {
        deterministic: true,
      },
    }),
    executionCapabilities: ["translate-text", "generate-text", "structured-detect"],
  },
  ollama: {
    kind: "local-server",
    meta: createTranslationProviderMeta({
      id: "ollama",
      label: "Ollama",
      description: "Local server provider used when a compatible Ollama endpoint is reachable.",
      transport: "http-api",
      setupRequirements: [
        {
          id: "ollama-endpoint",
          label: "Local Ollama endpoint",
          description: "A reachable Ollama HTTP endpoint must be available.",
        },
      ],
      capabilities: {
        localServer: true,
      },
    }),
    executionCapabilities: ["translate-text", "generate-text", "structured-detect"],
  },
  webllm: {
    kind: "browser-runtime",
    meta: createTranslationProviderMeta({
      id: "webllm",
      label: "WebLLM",
      description:
        "Browser-side enhanced provider with initialization and warmup lifecycle management.",
      transport: "browser-direct",
      setupRequirements: [
        {
          id: "webgpu-support",
          label: "WebGPU-capable browser runtime",
          description:
            "The current browser/runtime must expose the WebGPU features required by WebLLM.",
        },
      ],
      capabilities: {
        browserRuntime: true,
      },
    }),
    executionCapabilities: ["translate-text", "generate-text", "structured-detect"],
  },
  lmstudio: {
    kind: "local-server",
    meta: createTranslationProviderMeta({
      id: "lmstudio",
      label: "LM Studio",
      description:
        "Local OpenAI-compatible server provider configured through a manual endpoint and model.",
      transport: "http-api",
      setupRequirements: [
        {
          id: "lmstudio-endpoint",
          label: "LM Studio endpoint",
          description: "Enable the local LM Studio server and confirm the endpoint value.",
        },
        {
          id: "lmstudio-model",
          label: "LM Studio model",
          description:
            "Enter the local model id that LM Studio should run for fallback translation.",
        },
      ],
      capabilities: {
        localServer: true,
        defaultEnabled: false,
      },
    }),
    executionCapabilities: ["translate-text", "generate-text", "structured-detect"],
  },
  gateway: {
    kind: "remote-service",
    meta: createTranslationProviderMeta({
      id: "gateway",
      label: "AI Gateway",
      description:
        "Remote AI gateway provider for explicitly configured hosted models over http-api transport.",
      transport: "http-api",
      recommendedTransport: "http-api",
      setupRequirements: [
        {
          id: "gateway-base-url",
          label: "Gateway base URL",
          description:
            "Provide the compatible gateway base URL that will receive remote model requests.",
        },
        {
          id: "gateway-model",
          label: "Gateway model",
          description: "Enter the hosted gateway model id to use for fallback translation.",
        },
      ],
      capabilities: {
        defaultEnabled: false,
      },
    }),
    executionCapabilities: [
      "translate-text",
      "translate-batch",
      "generate-text",
      "structured-detect",
    ],
  },
};

const WASM_NMT_META = createTranslationProviderMeta({
  id: "wasm-nmt",
  label: "WASM NMT",
  description:
    "Lightweight offline translation baseline that provides a deterministic in-browser fallback before heavier model providers.",
  transport: "local-runtime",
  capabilities: {
    deterministic: true,
    offline: true,
  },
});

function getAiExecutionProviderMeta(
  providerId: string,
): ExecutionProviderMetaDefinition | undefined {
  return AI_EXECUTION_PROVIDER_META[providerId];
}

function createExecutionProviderStatus(
  meta: ExecutionProviderMetaDefinition["meta"],
  kind: ExecutionProviderKind,
  input: {
    state: ExecutionProviderStatus["state"];
    available: boolean;
    detail: string;
    checkedAt?: string;
    modelId?: string;
    supportedLanguagePairs?: ExecutionProviderStatus["supportedLanguagePairs"];
    setupRequirements?: ExecutionProviderStatus["setupRequirements"];
    capabilities?: ExecutionProviderStatus["capabilities"];
    activePair?: ExecutionProviderStatus["activePair"];
    cachedLanguagePairs?: ExecutionProviderStatus["cachedLanguagePairs"];
    registryUrl?: string;
    progress?: number;
    progressLabel?: string;
  },
): ExecutionProviderStatus {
  return {
    id: meta.id,
    kind,
    label: meta.label,
    description: meta.description,
    transport: meta.recommendedTransport ?? meta.transport,
    state: input.state,
    available: input.available,
    detail: input.detail,
    checkedAt: input.checkedAt ?? new Date().toISOString(),
    modelId: input.modelId,
    supportedLanguagePairs: input.supportedLanguagePairs,
    setupRequirements: input.setupRequirements ?? meta.setupRequirements,
    capabilities: input.capabilities ?? meta.capabilities,
    activePair: input.activePair,
    cachedLanguagePairs: input.cachedLanguagePairs,
    registryUrl: input.registryUrl,
    progress: input.progress,
    progressLabel: input.progressLabel,
  };
}

export function toExecutionProviderStatusFromAiState(
  state: AiProviderState,
): ExecutionProviderStatus {
  const meta =
    getAiExecutionProviderMeta(state.id) ??
    (() => {
      const builtinDefinition = listBuiltinTranslationProviderDefinitions().find(
        (definition) => definition.id === state.id,
      );

      return {
        kind: builtinDefinition?.kind ?? "remote-service",
        meta: createTranslationProviderMeta({
          id: state.id,
          label: state.id,
          description: `${state.id} diagnostics are available through the execution provider bridge.`,
          transport: "http-api",
        }),
        executionCapabilities: ["generate-text"] as const,
      } satisfies ExecutionProviderMetaDefinition;
    })();

  return createExecutionProviderStatus(meta.meta, meta.kind, {
    state: state.status,
    available: state.available,
    detail: state.message ?? `${meta.meta.label} diagnostics are unavailable.`,
    checkedAt: new Date(state.updatedAt).toISOString(),
    modelId: state.modelId,
    supportedLanguagePairs: [{ source: "any", target: "any" }],
  });
}

function createAiExecutionProvider(
  providerId: string,
  loadProvider: () => Promise<LegacyAiProvider>,
): ExecutionProvider {
  const definition = getAiExecutionProviderMeta(providerId);
  if (!definition) {
    throw new Error(`Missing execution provider metadata for AI provider ${providerId}.`);
  }

  return {
    id: providerId,
    kind: definition.kind,
    meta: definition.meta,
    executionCapabilities: definition.executionCapabilities,
    async getStatus(context?: ExecutionProviderContext) {
      const legacyProvider = await loadProvider();
      return toExecutionProviderStatusFromAiState(
        await legacyProvider.getStatus({
          model: context?.model,
          baseUrl: context?.baseUrl,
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
            transport: context?.transport,
            currentHost: context?.currentHost,
          }),
        );
      }

      await legacyProvider.ensureReady?.({
        model: context?.model,
        baseUrl: context?.baseUrl,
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
            transport: context?.transport,
            currentHost: context?.currentHost,
          }),
        );
      }

      await legacyProvider.ensureReady?.({
        model: context?.model,
        baseUrl: context?.baseUrl,
        transport: context?.transport,
        currentHost: context?.currentHost,
      });
      return this.getStatus(context);
    },
    async supportsPair() {
      return {
        supported: true,
        reason:
          providerId === "mock"
            ? "Mock translation accepts every language pair as a deterministic last resort."
            : `${definition.meta.label} is treated as broadly capable when the provider is ready.`,
      };
    },
    async translate(request, context) {
      const legacyProvider = await loadProvider();
      const result = await legacyProvider.translate({
        sourceLang: request.sourceLanguage,
        targetLang: request.targetLanguage,
        text: request.text,
        model: context?.model,
        baseUrl: context?.baseUrl,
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
            baseUrl: context?.baseUrl,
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
        transport: input.transport ?? context?.transport,
        currentHost: input.currentHost ?? context?.currentHost,
        timeoutMs: input.timeoutMs ?? context?.timeoutMs,
      });
    },
  };
}

function toWebLlmExecutionProviderStatus(state: StoredWebLlmRuntimeState): ExecutionProviderStatus {
  return toExecutionProviderStatusFromAiState({
    id: "webllm",
    status: state.state,
    available: state.state === "ready",
    message: getWebLlmRuntimeMessage(state),
    modelId: state.model,
    updatedAt: Date.parse(state.updatedAt) || Date.now(),
  });
}

function createWebLlmExecutionProvider(): ExecutionProvider {
  const definition = getAiExecutionProviderMeta("webllm");
  if (!definition) {
    throw new Error("Missing execution provider metadata for AI provider webllm.");
  }

  return {
    id: "webllm",
    kind: definition.kind,
    meta: definition.meta,
    executionCapabilities: definition.executionCapabilities,
    async getStatus(context) {
      return toExecutionProviderStatusFromAiState(await getWebLlmProviderState(context?.model));
    },
    async initialize(context) {
      return toWebLlmExecutionProviderStatus(await ensureWebLlmInitialized(context?.model));
    },
    async warmup(context) {
      return toWebLlmExecutionProviderStatus(await warmupWebLlmRuntime(context?.model));
    },
    async supportsPair() {
      return {
        supported: true,
        reason: `${definition.meta.label} is treated as broadly capable when the provider is ready.`,
      };
    },
    async translate(request, context) {
      const result = await translateWithWebLlmRuntime(
        {
          sourceLang: request.sourceLanguage,
          targetLang: request.targetLanguage,
          text: request.text,
          model: context?.model,
          baseUrl: context?.baseUrl,
          transport: context?.transport,
          currentHost: context?.currentHost,
          timeoutMs: context?.timeoutMs,
        },
        context?.model,
      );

      return result.text;
    },
    async generate(input, context) {
      return generateWithWebLlmRuntime(
        {
          ...input,
          model: input.model ?? context?.model,
          baseUrl: input.baseUrl ?? context?.baseUrl,
          transport: input.transport ?? context?.transport,
          currentHost: input.currentHost ?? context?.currentHost,
          timeoutMs: input.timeoutMs ?? context?.timeoutMs,
        },
        input.model ?? context?.model,
      );
    },
  };
}

function createTranslationExecutionProvider(
  provider: TranslationProvider,
  kind: ExecutionProviderKind,
  executionCapabilities: readonly ExecutionCapability[],
): ExecutionProvider {
  const maybeManagedProvider = provider as Partial<ExecutionProvider>;

  return {
    id: provider.id,
    kind,
    meta: provider.meta,
    executionCapabilities,
    async getStatus(context) {
      const status = await provider.getStatus(context);
      return {
        ...status,
        kind,
      };
    },
    initialize: maybeManagedProvider.initialize?.bind(provider),
    warmup: maybeManagedProvider.warmup?.bind(provider),
    supportsPair: provider.supportsPair?.bind(provider),
    translate: provider.translate?.bind(provider),
    translateBatch: provider.translateBatch?.bind(provider),
  };
}

function createLazyTranslationExecutionProvider(
  providerId: string,
  kind: ExecutionProviderKind,
  meta: ExecutionProvider["meta"],
  executionCapabilities: readonly ExecutionCapability[],
  loadProvider: () => Promise<ExecutionProvider>,
): ExecutionProvider {
  return {
    id: providerId,
    kind,
    meta,
    executionCapabilities,
    async getStatus(context) {
      const status = await (await loadProvider()).getStatus(context);
      return {
        ...status,
        kind,
      };
    },
    async initialize(context) {
      const provider = await loadProvider();
      return provider.initialize?.(context) ?? provider.getStatus(context);
    },
    async warmup(context) {
      const provider = await loadProvider();
      return provider.warmup?.(context) ?? provider.getStatus(context);
    },
    async supportsPair(sourceLanguage, targetLanguage, context) {
      const provider = await loadProvider();
      return (
        (await provider.supportsPair?.(sourceLanguage, targetLanguage, context)) ?? {
          supported: true,
          reason: `${meta.label} is treated as broadly capable when the provider is ready.`,
        }
      );
    },
    async translate(request, context) {
      const provider = await loadProvider();
      if (!provider.translate) {
        throw new Error(`${meta.label} does not implement text translation.`);
      }

      return provider.translate(request, context);
    },
    async translateBatch(request, context) {
      const provider = await loadProvider();
      if (!provider.translateBatch) {
        throw new Error(`${meta.label} does not implement batch translation.`);
      }

      return provider.translateBatch(request, context);
    },
  };
}

export const BUILTIN_EXECUTION_PROVIDERS: ExecutionProvider[] = [
  createAiExecutionProvider("ollama", async () => ollamaAiProvider),
  createLazyTranslationExecutionProvider(
    "wasm-nmt",
    "wasm-runtime",
    WASM_NMT_META,
    ["translate-text", "translate-batch"],
    loadWasmNmtTranslationProvider,
  ),
  createWebLlmExecutionProvider(),
  ...FREE_ANYLANG_TRANSLATION_PROVIDERS.map((provider) =>
    createTranslationExecutionProvider(provider, "remote-service", [
      "translate-text",
      "translate-batch",
    ]),
  ),
  createTranslationExecutionProvider(microsoftTranslationProvider, "remote-service", [
    "translate-text",
    "translate-batch",
  ]),
  createTranslationExecutionProvider(deeplTranslationProvider, "remote-service", [
    "translate-text",
    "translate-batch",
  ]),
  createTranslationExecutionProvider(libretranslateTranslationProvider, "remote-service", [
    "translate-text",
    "translate-batch",
  ]),
  createAiExecutionProvider("lmstudio", async () => lmStudioAiProvider),
  createAiExecutionProvider("gateway", async () => gatewayAiProvider),
  ...(MOCK_TRANSLATION_ENABLED
    ? [createAiExecutionProvider("mock", async () => mockAiProvider)]
    : []),
];

import { createTranslationProviderMeta } from "../../../../../packages/translation-runtime/src/index.js";
import type { AiProviderState } from "~/lib/ai/types";
import { gatewayAiProvider } from "../ai/providers/gateway";
import { lmStudioAiProvider } from "../ai/providers/lmstudio";
import { mockAiProvider } from "../ai/providers/mock";
import { ollamaAiProvider } from "../ai/providers/ollama";
import { webLlmAiProvider } from "../ai/providers/webllm";
import { MOCK_TRANSLATION_ENABLED } from "~/lib/runtime/feature-flags";
import { libretranslateTranslationProvider } from "../translation/providers/anylang/libretranslate";
import { wasmNmtTranslationProvider } from "../translation/providers/wasm-nmt";
import type {
  ExecutionCapability,
  ExecutionProvider,
  ExecutionProviderContext,
  ExecutionProviderId,
  ExecutionProviderKind,
  ExecutionProviderStatus,
} from "./types";

interface ExecutionProviderMetaDefinition {
  kind: ExecutionProviderKind;
  meta: ReturnType<typeof createTranslationProviderMeta>;
  executionCapabilities: readonly ExecutionCapability[];
}

const AI_EXECUTION_PROVIDER_META: Record<
  Exclude<ExecutionProviderId, "wasm-nmt" | "libretranslate">,
  ExecutionProviderMetaDefinition
> = {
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
    executionCapabilities: ["translate-text", "generate-text", "structured-detect"],
  },
};

function createExecutionProviderStatus(
  meta: ExecutionProviderMetaDefinition["meta"],
  kind: ExecutionProviderKind,
  input: {
    state: ExecutionProviderStatus["state"];
    available: boolean;
    detail: string;
    checkedAt?: string;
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
  const meta = AI_EXECUTION_PROVIDER_META[state.id];

  return createExecutionProviderStatus(meta.meta, meta.kind, {
    state: state.status,
    available: state.available,
    detail: state.message ?? `${meta.meta.label} diagnostics are unavailable.`,
    checkedAt: new Date(state.updatedAt).toISOString(),
    supportedLanguagePairs: [{ source: "any", target: "any" }],
  });
}

function createAiExecutionProvider(legacyProvider: typeof ollamaAiProvider): ExecutionProvider {
  const definition = AI_EXECUTION_PROVIDER_META[legacyProvider.id];

  return {
    id: legacyProvider.id,
    kind: definition.kind,
    meta: definition.meta,
    executionCapabilities: definition.executionCapabilities,
    async getStatus(context?: ExecutionProviderContext) {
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
          legacyProvider.id === "mock"
            ? "Mock translation accepts every language pair as a deterministic last resort."
            : `${definition.meta.label} is treated as broadly capable when the provider is ready.`,
      };
    },
    async translate(request, context) {
      const result = await legacyProvider.translate({
        sourceLang: request.sourceLanguage,
        targetLang: request.targetLanguage,
        text: request.text,
        model: context?.model,
        baseUrl: context?.baseUrl,
        transport: context?.transport,
        currentHost: context?.currentHost,
      });

      return result.text;
    },
    async generate(input, context) {
      return legacyProvider.generate({
        ...input,
        model: input.model ?? context?.model,
        baseUrl: input.baseUrl ?? context?.baseUrl,
        transport: input.transport ?? context?.transport,
        currentHost: input.currentHost ?? context?.currentHost,
      });
    },
  };
}

function createTranslationExecutionProvider(
  provider: typeof libretranslateTranslationProvider | typeof wasmNmtTranslationProvider,
  kind: ExecutionProviderKind,
  executionCapabilities: readonly ExecutionCapability[],
): ExecutionProvider {
  const maybeManagedProvider = provider as Partial<ExecutionProvider>;

  return {
    id: provider.id as ExecutionProviderId,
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

export const BUILTIN_EXECUTION_PROVIDERS: ExecutionProvider[] = [
  createAiExecutionProvider(ollamaAiProvider),
  createTranslationExecutionProvider(wasmNmtTranslationProvider, "wasm-runtime", [
    "translate-text",
    "translate-batch",
  ]),
  createAiExecutionProvider(webLlmAiProvider),
  createTranslationExecutionProvider(libretranslateTranslationProvider, "remote-service", [
    "translate-text",
    "translate-batch",
  ]),
  createAiExecutionProvider(lmStudioAiProvider),
  createAiExecutionProvider(gatewayAiProvider),
  ...(MOCK_TRANSLATION_ENABLED ? [createAiExecutionProvider(mockAiProvider)] : []),
];

import {
  dispatchAiProviderTask,
  dispatchAiTranslate,
  dispatchAiTranslateBatch,
} from "~/lib/ai/dispatcher";
import type { AiProviderId, AiProviderState } from "~/lib/ai/types";
import { MOCK_TRANSLATION_ENABLED } from "~/lib/runtime/feature-flags";
import { chatgptTranslationProvider } from "~/lib/translation/providers/anylang/chatgpt";
import {
  isAnylangProviderMeta,
  resolveAnylangTransport,
} from "~/lib/translation/providers/anylang/base";
import { libretranslateTranslationProvider } from "~/lib/translation/providers/anylang/libretranslate";
import { wasmNmtTranslationProvider } from "~/lib/translation/providers/wasm-nmt";
import {
  createTranslationProviderMeta,
  createTranslationProviderRegistry,
  createTranslationProviderStatus as createSharedTranslationProviderStatus,
  getTranslationProviderById as getSharedTranslationProviderById,
  listTranslationProviderIds as listSharedTranslationProviderIds,
  listTranslationProviders as listSharedTranslationProviders,
  normalizeTranslationProviderId as normalizeSharedTranslationProviderId,
  type CreateTranslationProviderStatusInput,
  type TranslationBatchRequest,
  type TranslationLanguagePair as SharedTranslationLanguagePair,
  type TranslationPairSupportResult as SharedTranslationPairSupportResult,
  type TranslationProvider as SharedTranslationProvider,
  type TranslationProviderContext as SharedTranslationProviderContext,
  type TranslationProviderId as SharedTranslationProviderId,
  type TranslationProviderMeta,
  type TranslationProviderState as SharedTranslationProviderState,
  type TranslationProviderStatus as SharedTranslationProviderStatus,
  type TranslationTaskKind as SharedTranslationTaskKind,
  type TranslationTransport as SharedTranslationTransport,
} from "../../../../../../packages/translation-runtime/src/index.js";

export type ProviderState = SharedTranslationProviderState;

export type TranslationProviderId = SharedTranslationProviderId;
export type TranslationTaskKind = SharedTranslationTaskKind;
export type TranslationTransport = SharedTranslationTransport;
export type TranslationRouteAttemptStage = "route" | "fallback";
export type TranslationRouteAttemptReasonCode =
  | "disabled"
  | "blocked-by-mode"
  | "blocked-by-policy"
  | "blocked-by-transport"
  | "not-ready"
  | "setup-required"
  | "pair-unsupported"
  | "selected"
  | "failed"
  | "fallback-selected";

export type TranslationProviderKind =
  | "mock"
  | "local-server"
  | "wasm-runtime"
  | "browser-runtime"
  | "remote-service";

export type TranslationLanguagePair = SharedTranslationLanguagePair;
export type ProviderPairSupportResult = SharedTranslationPairSupportResult;
export type TranslationProviderContext = SharedTranslationProviderContext;

export interface TranslationProviderStatus extends SharedTranslationProviderStatus {
  kind: TranslationProviderKind;
}

export interface ExtensionTranslationProvider extends SharedTranslationProvider {
  kind: TranslationProviderKind;
  meta: TranslationProviderMeta;
  getStatus(
    context?: TranslationProviderContext,
  ): Promise<TranslationProviderStatus> | TranslationProviderStatus;
  initialize?(
    context?: TranslationProviderContext,
  ): Promise<TranslationProviderStatus> | TranslationProviderStatus;
  warmup?(
    context?: TranslationProviderContext,
  ): Promise<TranslationProviderStatus> | TranslationProviderStatus;
}

const AI_TRANSLATION_PROVIDER_META: Record<
  AiProviderId,
  {
    kind: TranslationProviderKind;
    meta: TranslationProviderMeta;
  }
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
  },
  lmstudio: {
    kind: "local-server",
    meta: createTranslationProviderMeta({
      id: "lmstudio",
      label: "LM Studio",
      description: "Local OpenAI-compatible server provider configured through a manual endpoint and model.",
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
          description: "Enter the local model id that LM Studio should run for fallback translation.",
        },
      ],
      capabilities: {
        localServer: true,
        defaultEnabled: false,
      },
    }),
  },
  gateway: {
    kind: "remote-service",
    meta: createTranslationProviderMeta({
      id: "gateway",
      label: "AI Gateway",
      description: "Remote AI gateway provider for explicitly configured hosted models over http-api transport.",
      transport: "http-api",
      recommendedTransport: "http-api",
      setupRequirements: [
        {
          id: "gateway-base-url",
          label: "Gateway base URL",
          description: "Provide the compatible gateway base URL that will receive remote model requests.",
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
  },
};

function getAiTranslationProviderMeta(providerId: AiProviderId) {
  const entry = AI_TRANSLATION_PROVIDER_META[providerId];
  if (!entry) {
    throw new Error(`Missing translation metadata for AI provider ${providerId}`);
  }

  return entry;
}

function createTranslationProviderStatus(
  meta: TranslationProviderMeta,
  kind: TranslationProviderKind,
  input: CreateTranslationProviderStatusInput,
): TranslationProviderStatus {
  return {
    ...createSharedTranslationProviderStatus(meta, input),
    kind,
  };
}

function withTranslationProviderKind(
  provider: SharedTranslationProvider,
  kind: TranslationProviderKind,
): ExtensionTranslationProvider {
  return {
    ...provider,
    kind,
    meta: provider.meta,
    async getStatus(context) {
      const status = await provider.getStatus(context);
      return {
        ...status,
        kind,
      };
    },
    supportsPair: provider.supportsPair?.bind(provider),
    translate: provider.translate.bind(provider),
    translateBatch: provider.translateBatch?.bind(provider),
  };
}

function createAiTranslationProvider(providerId: AiProviderId): ExtensionTranslationProvider {
  const entry = getAiTranslationProviderMeta(providerId);

  return {
    id: providerId,
    kind: entry.kind,
    meta: entry.meta,
    async getStatus(context) {
      const result = await dispatchAiProviderTask({
        task: "provider.get-status",
        providerId,
        model: context?.model,
        baseUrl: context?.baseUrl,
        transport: context?.transport,
      });

      return toTranslationProviderStatusFromAiState(result.state);
    },
    async initialize(context) {
      const result = await dispatchAiProviderTask({
        task: "provider.initialize",
        providerId,
        model: context?.model,
        baseUrl: context?.baseUrl,
        transport: context?.transport,
      });

      return toTranslationProviderStatusFromAiState(result.state);
    },
    async warmup(context) {
      const result = await dispatchAiProviderTask({
        task: "provider.warmup",
        providerId,
        model: context?.model,
        baseUrl: context?.baseUrl,
        transport: context?.transport,
      });

      return toTranslationProviderStatusFromAiState(result.state);
    },
    async supportsPair(): Promise<ProviderPairSupportResult> {
      return {
        supported: true,
        reason:
          providerId === "mock"
            ? "Mock translation accepts every language pair as a deterministic last resort."
            : `${entry.meta.label} is treated as broadly capable when the provider is ready.`,
      };
    },
    async translate(request, context) {
      const result = await dispatchAiTranslate({
        providerId,
        sourceLang: request.sourceLanguage,
        targetLang: request.targetLanguage,
        text: request.text,
        model: context?.model,
        baseUrl: context?.baseUrl,
        transport: context?.transport,
      });

      return result.text;
    },
    async translateBatch(request, context) {
      const result = await dispatchAiTranslateBatch({
        providerId,
        sourceLang: request.sourceLanguage,
        targetLang: request.targetLanguage,
        texts: request.texts,
        model: context?.model,
        baseUrl: context?.baseUrl,
        transport: context?.transport,
      });

      return result.texts;
    },
  };
}

const registeredTranslationProviders: ExtensionTranslationProvider[] = [
  createAiTranslationProvider("ollama"),
  wasmNmtTranslationProvider as ExtensionTranslationProvider,
  createAiTranslationProvider("webllm"),
  withTranslationProviderKind(libretranslateTranslationProvider, "remote-service"),
  withTranslationProviderKind(chatgptTranslationProvider, "remote-service"),
  createAiTranslationProvider("lmstudio"),
  createAiTranslationProvider("gateway"),
  ...(MOCK_TRANSLATION_ENABLED ? [createAiTranslationProvider("mock")] : []),
];

const translationProviderRegistry = createTranslationProviderRegistry(
  registeredTranslationProviders,
);

export function isManagedAiTranslationProviderId(
  providerId: TranslationProviderId,
): providerId is AiProviderId {
  return (
    providerId === "ollama" ||
    providerId === "webllm" ||
    providerId === "gateway" ||
    providerId === "lmstudio" ||
    (MOCK_TRANSLATION_ENABLED && providerId === "mock")
  );
}

export function toTranslationProviderStatusFromAiState(
  state: AiProviderState,
): TranslationProviderStatus {
  const entry = getAiTranslationProviderMeta(state.id);

  return createTranslationProviderStatus(entry.meta, entry.kind, {
    state: state.status,
    available: state.available,
    detail: state.message ?? `${entry.meta.label} diagnostics are unavailable.`,
    checkedAt: new Date(state.updatedAt).toISOString(),
    supportedLanguagePairs: [{ source: "any", target: "any" }],
  });
}

export function normalizeRegisteredTranslationProviderId(
  providerId: string | undefined | null,
): TranslationProviderId | undefined {
  const normalizedProviderId = normalizeSharedTranslationProviderId(providerId);
  if (!normalizedProviderId) {
    return undefined;
  }

  return translationProviderRegistry.has(normalizedProviderId) ? normalizedProviderId : undefined;
}

export function getTranslationProviderById(
  providerId: TranslationProviderId,
): ExtensionTranslationProvider | null {
  return (
    (getSharedTranslationProviderById(translationProviderRegistry, providerId) as
      | ExtensionTranslationProvider
      | undefined) ?? null
  );
}

export function getRegisteredTranslationProviders(): ExtensionTranslationProvider[] {
  return listSharedTranslationProviders(
    translationProviderRegistry,
  ) as ExtensionTranslationProvider[];
}

export function listRegisteredTranslationProviderIds(): TranslationProviderId[] {
  return listSharedTranslationProviderIds(translationProviderRegistry);
}

export async function translateWithRegisteredTranslationProvider(
  providerId: TranslationProviderId,
  request: {
    sourceLanguage?: string;
    targetLanguage: string;
    text: string;
  },
  context?: TranslationProviderContext,
): Promise<string> {
  const provider = getTranslationProviderById(providerId);
  if (!provider) {
    throw new Error(`Missing translation provider ${providerId}`);
  }

  return provider.translate(request, context);
}

export async function translateBatchWithRegisteredTranslationProvider(
  providerId: TranslationProviderId,
  request: TranslationBatchRequest,
  context?: TranslationProviderContext,
): Promise<string[]> {
  const provider = getTranslationProviderById(providerId);
  if (!provider) {
    throw new Error(`Missing translation provider ${providerId}`);
  }

  if (provider.translateBatch) {
    return provider.translateBatch(request, context);
  }

  return Promise.all(
    request.texts.map((text) =>
      provider.translate(
        {
          sourceLanguage: request.sourceLanguage,
          targetLanguage: request.targetLanguage,
          text,
        },
        context,
      ),
    ),
  );
}

export function getTranslationProviderSelectionLabel(
  providerId: TranslationProviderId,
): string | undefined {
  return getTranslationProviderById(providerId)?.meta.label;
}

export function isAnylangTranslationProvider(providerId: TranslationProviderId): boolean {
  const provider = getTranslationProviderById(providerId);
  return provider ? isAnylangProviderMeta(provider.meta) : false;
}

export function getTranslationProviderTransport(
  providerId: TranslationProviderId,
  context?: TranslationProviderContext,
): TranslationProviderMeta["transport"] | undefined {
  const provider = getTranslationProviderById(providerId);
  if (!provider) {
    return undefined;
  }

  return isAnylangProviderMeta(provider.meta)
    ? resolveAnylangTransport(provider.meta, context)
    : provider.meta.transport;
}

function normalizeProviderVariantSegment(value: string | undefined): string | undefined {
  const normalizedValue = value?.trim();
  if (!normalizedValue) {
    return undefined;
  }

  return normalizedValue.replace(/\/+$/, "");
}

export function getTranslationProviderVariant(
  providerId: TranslationProviderId,
  context?: TranslationProviderContext,
): string {
  const provider = getTranslationProviderById(providerId);
  if (!provider) {
    return "unknown";
  }

  const segments: string[] = [
    getTranslationProviderTransport(providerId, context) ?? provider.meta.transport,
  ];

  const baseUrl = normalizeProviderVariantSegment(context?.baseUrl);
  if (
    baseUrl &&
    (isAnylangProviderMeta(provider.meta) || providerId === "gateway" || providerId === "lmstudio")
  ) {
    segments.push(`base=${baseUrl}`);
  }

  const model = normalizeProviderVariantSegment(context?.model);
  if (
    model &&
    (providerId === "chatgpt" ||
      providerId === "webllm" ||
      providerId === "gateway" ||
      providerId === "lmstudio")
  ) {
    segments.push(`model=${model}`);
  }

  return segments.join("|");
}

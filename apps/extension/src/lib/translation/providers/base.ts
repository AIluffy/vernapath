import { getAiProviderById } from "~/lib/ai/registry";
import { warmupWebLlmRuntime } from "~/lib/ai/runtime/webllm-runtime";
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

const AI_TRANSLATION_PROVIDER_META = {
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
} satisfies Record<
  AiProviderId,
  {
    kind: TranslationProviderKind;
    meta: TranslationProviderMeta;
  }
>;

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
  const entry = AI_TRANSLATION_PROVIDER_META[providerId];

  return {
    id: providerId,
    kind: entry.kind,
    meta: entry.meta,
    async getStatus() {
      const provider = getAiProviderById(providerId);
      if (!provider) {
        return createTranslationProviderStatus(entry.meta, entry.kind, {
          state: "unavailable",
          available: false,
          detail: `Missing AI provider ${providerId}.`,
        });
      }

      return toTranslationProviderStatusFromAiState(await provider.getStatus());
    },
    async initialize() {
      const provider = getAiProviderById(providerId);
      if (!provider) {
        throw new Error(`Missing AI provider ${providerId}`);
      }

      await provider.ensureReady?.();
      return this.getStatus();
    },
    async warmup(context) {
      const provider = getAiProviderById(providerId);
      if (!provider) {
        throw new Error(`Missing AI provider ${providerId}`);
      }

      await provider.ensureReady?.();
      if (providerId === "webllm") {
        await warmupWebLlmRuntime(context?.model);
      }
      return this.getStatus();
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
    async translate(request) {
      const provider = getAiProviderById(providerId);
      if (!provider?.translate) {
        throw new Error(`Missing translation implementation for ${providerId}`);
      }

      const result = await provider.translate({
        sourceLang: request.sourceLanguage,
        targetLang: request.targetLanguage,
        text: request.text,
      });
      return result.text;
    },
    async translateBatch(request, context) {
      return Promise.all(
        request.texts.map((text) =>
          this.translate(
            {
              sourceLanguage: request.sourceLanguage,
              targetLanguage: request.targetLanguage,
              text,
            },
            context,
          ),
        ),
      );
    },
  };
}

const registeredTranslationProviders: ExtensionTranslationProvider[] = [
  createAiTranslationProvider("ollama"),
  wasmNmtTranslationProvider as ExtensionTranslationProvider,
  createAiTranslationProvider("webllm"),
  withTranslationProviderKind(libretranslateTranslationProvider, "remote-service"),
  withTranslationProviderKind(chatgptTranslationProvider, "remote-service"),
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
    (MOCK_TRANSLATION_ENABLED && providerId === "mock")
  );
}

export function toTranslationProviderStatusFromAiState(
  state: AiProviderState,
): TranslationProviderStatus {
  const entry = AI_TRANSLATION_PROVIDER_META[state.id];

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
  if (baseUrl && isAnylangProviderMeta(provider.meta)) {
    segments.push(`base=${baseUrl}`);
  }

  const model = normalizeProviderVariantSegment(context?.model);
  if (model && (providerId === "chatgpt" || providerId === "webllm")) {
    segments.push(`model=${model}`);
  }

  return segments.join("|");
}

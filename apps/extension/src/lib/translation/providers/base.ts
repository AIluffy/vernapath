import type { AiProviderId, AiProviderState, AiProviderStatus } from "~/lib/ai/types";
import { MOCK_TRANSLATION_ENABLED } from "~/lib/runtime/feature-flags";

export type ProviderState = AiProviderStatus | "not-installed";

export type TranslationProviderId = AiProviderId | "wasm-nmt";
export type TranslationTaskKind = "page-fallback";
export type TranslationRouteAttemptStage = "route" | "fallback";
export type TranslationRouteAttemptReasonCode =
  | "disabled"
  | "blocked-by-mode"
  | "blocked-by-policy"
  | "not-ready"
  | "pair-unsupported"
  | "selected"
  | "failed"
  | "fallback-selected";

export type TranslationProviderKind = "mock" | "local-server" | "wasm-runtime" | "browser-runtime";

export interface TranslationLanguagePair {
  source: string;
  target: string;
}

export interface ProviderPairSupportResult {
  supported: boolean;
  reason: string;
}

export interface TranslationProviderContext {
  baseUrl?: string;
  model?: string;
  enabled?: boolean;
  autoWarmup?: boolean;
  eagerLifecycle?: boolean;
  translationTask?: TranslationTaskKind;
  allowBrowserRuntimeTranslation?: boolean;
  sourceLanguage?: string;
  targetLanguage?: string;
  currentMode?: "lite" | "enhanced";
  timeoutMs?: number;
}

export interface TranslationProviderStatus {
  id: TranslationProviderId;
  kind: TranslationProviderKind;
  label: string;
  description: string;
  state: ProviderState;
  available: boolean;
  detail: string;
  checkedAt: string;
  supportedLanguagePairs?: TranslationLanguagePair[];
}

const AI_TRANSLATION_PROVIDER_META = {
  mock: {
    kind: "mock",
    label: "Mock Translation",
    description:
      "Simple local fallback that rewrites visible text so fallback behavior stays inspectable.",
  },
  ollama: {
    kind: "local-server",
    label: "Ollama",
    description: "Local server provider used when a compatible Ollama endpoint is reachable.",
  },
  webllm: {
    kind: "browser-runtime",
    label: "WebLLM",
    description:
      "Browser-side enhanced provider with initialization and warmup lifecycle management.",
  },
} satisfies Record<
  AiProviderId,
  {
    kind: TranslationProviderKind;
    label: string;
    description: string;
  }
>;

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
  const meta = AI_TRANSLATION_PROVIDER_META[state.id];

  return {
    id: state.id,
    kind: meta.kind,
    label: meta.label,
    description: meta.description,
    state: state.status,
    available: state.available,
    detail: state.message ?? `${meta.label} diagnostics are unavailable.`,
    checkedAt: new Date(state.updatedAt).toISOString(),
    supportedLanguagePairs: [{ source: "any", target: "any" }],
  };
}

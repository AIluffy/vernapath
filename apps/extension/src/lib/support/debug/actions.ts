import type { AiProviderId } from "~/lib/domains/ai/types";
import type { TranslationProviderId } from "~/lib/domains/translation/providers/base";

export const DEBUG_ACTION_IDS = [
  "native.switch",
  "ollama.translate",
  "webllm.translate",
  "wasm-nmt.translate",
  "ollama.detect",
  "webllm.detect",
] as const;

export type DebugActionId = (typeof DEBUG_ACTION_IDS)[number];
export type DebugActionProviderGroupId = "native" | "ollama" | "webllm" | "wasm-nmt";

export interface DebugActionDefinition {
  id: DebugActionId;
  label: string;
  description: string;
}

export interface DebugActionProviderGroup {
  id: DebugActionProviderGroupId;
  label: string;
  description: string;
  actionIds: DebugActionId[];
}

const DEBUG_ACTION_ID_SET = new Set<string>(DEBUG_ACTION_IDS);

export const DEBUG_ACTION_DEFINITIONS: Record<DebugActionId, DebugActionDefinition> = {
  "native.switch": {
    id: "native.switch",
    label: "Native switch",
    description: "Run the site's native language switch path without translation fallback.",
  },
  "ollama.translate": {
    id: "ollama.translate",
    label: "Ollama translate",
    description: "Allow debug fallback translation through Ollama only.",
  },
  "webllm.translate": {
    id: "webllm.translate",
    label: "WebLLM translate",
    description: "Allow debug fallback translation through WebLLM only.",
  },
  "wasm-nmt.translate": {
    id: "wasm-nmt.translate",
    label: "WASM NMT translate",
    description: "Allow debug fallback translation through the offline WASM runtime.",
  },
  "ollama.detect": {
    id: "ollama.detect",
    label: "Ollama detect",
    description: "Allow Ollama-backed LLM detection during debug analysis refresh.",
  },
  "webllm.detect": {
    id: "webllm.detect",
    label: "WebLLM detect",
    description: "Allow WebLLM-backed LLM detection during debug analysis refresh.",
  },
};

export const DEBUG_ACTION_PROVIDER_GROUPS: DebugActionProviderGroup[] = [
  {
    id: "native",
    label: "Native",
    description: "Actions that exercise the site's built-in switcher.",
    actionIds: ["native.switch"],
  },
  {
    id: "ollama",
    label: "Ollama",
    description: "Local server actions backed by the configured Ollama endpoint.",
    actionIds: ["ollama.translate", "ollama.detect"],
  },
  {
    id: "webllm",
    label: "WebLLM",
    description: "Browser runtime actions backed by the local WebLLM model.",
    actionIds: ["webllm.translate", "webllm.detect"],
  },
  {
    id: "wasm-nmt",
    label: "WASM NMT",
    description: "Offline translation fallback actions.",
    actionIds: ["wasm-nmt.translate"],
  },
];

const DEBUG_TRANSLATION_ACTION_PROVIDER_MAP: Partial<Record<DebugActionId, TranslationProviderId>> =
  {
    "ollama.translate": "ollama",
    "webllm.translate": "webllm",
    "wasm-nmt.translate": "wasm-nmt",
  };

const DEBUG_DETECTION_ACTION_PROVIDER_MAP: Partial<Record<DebugActionId, AiProviderId>> = {
  "ollama.detect": "ollama",
  "webllm.detect": "webllm",
};

export function normalizeDebugActionId(value?: string | null): DebugActionId | null {
  if (!value || !DEBUG_ACTION_ID_SET.has(value)) {
    return null;
  }

  return value as DebugActionId;
}

export function normalizeDebugActionIds(values?: readonly string[] | null): DebugActionId[] {
  const normalized = new Set<DebugActionId>();

  for (const value of values ?? []) {
    const actionId = normalizeDebugActionId(value);
    if (actionId) {
      normalized.add(actionId);
    }
  }

  return DEBUG_ACTION_IDS.filter((actionId) => normalized.has(actionId));
}

export function isDebugActionEnabled(
  actionId: DebugActionId,
  enabledActions?: readonly string[] | null,
): boolean {
  return normalizeDebugActionIds(enabledActions).includes(actionId);
}

export function getDebugTranslationProviderIds(
  enabledActions?: readonly string[] | null,
): TranslationProviderId[] {
  const providers = new Set<TranslationProviderId>();

  for (const actionId of normalizeDebugActionIds(enabledActions)) {
    const providerId = DEBUG_TRANSLATION_ACTION_PROVIDER_MAP[actionId];
    if (providerId) {
      providers.add(providerId);
    }
  }

  return Array.from(providers);
}

export function getDebugDetectionProviderIds(
  enabledActions?: readonly string[] | null,
): AiProviderId[] {
  const providers = new Set<AiProviderId>();

  for (const actionId of normalizeDebugActionIds(enabledActions)) {
    const providerId = DEBUG_DETECTION_ACTION_PROVIDER_MAP[actionId];
    if (providerId) {
      providers.add(providerId);
    }
  }

  return Array.from(providers);
}

import type {
  TranslationProviderCapabilityMap,
  TranslationProviderMeta,
  TranslationProviderState,
  TranslationProviderStatus,
} from "./types.js";
import { createTranslationProviderSetupRequirement } from "./provider-meta.js";

export interface CreateTranslationProviderStatusInput {
  state: TranslationProviderState;
  available: boolean;
  detail?: string;
  checkedAt?: string | Date;
  supportedLanguagePairs?: TranslationProviderStatus["supportedLanguagePairs"];
  capabilities?: TranslationProviderCapabilityMap;
}

function normalizeCheckedAt(checkedAt?: string | Date): string {
  if (!checkedAt) {
    return new Date().toISOString();
  }

  return checkedAt instanceof Date ? checkedAt.toISOString() : new Date(checkedAt).toISOString();
}

function buildDefaultDetail(
  meta: TranslationProviderMeta,
  state: TranslationProviderState,
): string {
  if (state === "ready") {
    return `${meta.label} is ready.`;
  }

  if (state === "download-required") {
    return `${meta.label} requires a download before it can run.`;
  }

  if (state === "initializing") {
    return `${meta.label} is initializing.`;
  }

  if (state === "offline") {
    return `${meta.label} is offline.`;
  }

  if (state === "unsupported") {
    return `${meta.label} is unsupported in the current runtime.`;
  }

  if (state === "disabled") {
    return `${meta.label} is disabled.`;
  }

  if (state === "not-installed") {
    return `${meta.label} is not installed.`;
  }

  if (state === "warming-up") {
    return `${meta.label} is warming up.`;
  }

  if (state === "unavailable") {
    return `${meta.label} is currently unavailable.`;
  }

  return `${meta.label} status is ${state}.`;
}

export function createTranslationProviderStatus(
  meta: TranslationProviderMeta,
  input: CreateTranslationProviderStatusInput,
): TranslationProviderStatus {
  return {
    id: meta.id,
    label: meta.label,
    description: meta.description,
    transport: meta.transport,
    state: input.state,
    available: input.available,
    detail: input.detail?.trim() || buildDefaultDetail(meta, input.state),
    checkedAt: normalizeCheckedAt(input.checkedAt),
    supportedLanguagePairs: input.supportedLanguagePairs ?? meta.supportedLanguagePairs,
    setupRequirements: meta.setupRequirements?.map((requirement) =>
      createTranslationProviderSetupRequirement(requirement),
    ),
    capabilities: input.capabilities ?? meta.capabilities,
  };
}

export function createUnavailableTranslationProviderStatus(
  meta: TranslationProviderMeta,
  detail: string,
  checkedAt?: string | Date,
): TranslationProviderStatus {
  return createTranslationProviderStatus(meta, {
    state: "unavailable",
    available: false,
    detail,
    checkedAt,
  });
}

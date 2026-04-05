import type {
  TranslationLanguagePair,
  TranslationProviderCapabilityMap,
  TranslationProviderId,
  TranslationProviderMeta,
  TranslationProviderSetupRequirement,
  TranslationTransport,
} from "./types.js";

function normalizeId(id: string): TranslationProviderId {
  const trimmed = id.trim();
  if (trimmed.length === 0) {
    throw new Error("Translation provider id cannot be empty.");
  }

  return trimmed;
}

export interface CreateTranslationProviderMetaInput {
  id: TranslationProviderId;
  label: string;
  description: string;
  transport: TranslationTransport;
  supportedTransports?: TranslationTransport[];
  recommendedTransport?: TranslationTransport;
  setupRequirements?: TranslationProviderSetupRequirement[];
  supportedLanguagePairs?: TranslationLanguagePair[];
  capabilities?: TranslationProviderCapabilityMap;
}

export function createTranslationProviderSetupRequirement(
  requirement: TranslationProviderSetupRequirement,
): TranslationProviderSetupRequirement {
  return {
    ...requirement,
    id: normalizeId(requirement.id),
    label: requirement.label.trim(),
    description: requirement.description.trim(),
    required: requirement.required ?? true,
    learnMoreUrl: requirement.learnMoreUrl?.trim() || undefined,
  };
}

export function createTranslationProviderMeta(
  input: CreateTranslationProviderMetaInput,
): TranslationProviderMeta {
  return {
    id: normalizeId(input.id),
    label: input.label.trim(),
    description: input.description.trim(),
    transport: input.transport,
    supportedTransports: input.supportedTransports?.map((transport) => transport),
    recommendedTransport: input.recommendedTransport,
    setupRequirements: input.setupRequirements?.map((requirement) =>
      createTranslationProviderSetupRequirement(requirement),
    ),
    supportedLanguagePairs: input.supportedLanguagePairs?.map((pair) => ({
      source: pair.source.trim(),
      target: pair.target.trim(),
    })),
    capabilities: input.capabilities ? { ...input.capabilities } : undefined,
  };
}

export function withTranslationProviderCapabilities(
  meta: TranslationProviderMeta,
  capabilities: TranslationProviderCapabilityMap,
): TranslationProviderMeta {
  return {
    ...meta,
    capabilities: { ...meta.capabilities, ...capabilities },
  };
}

export function withTranslationProviderSetupRequirements(
  meta: TranslationProviderMeta,
  setupRequirements: TranslationProviderSetupRequirement[],
): TranslationProviderMeta {
  return {
    ...meta,
    setupRequirements: setupRequirements.map((requirement) =>
      createTranslationProviderSetupRequirement(requirement),
    ),
  };
}

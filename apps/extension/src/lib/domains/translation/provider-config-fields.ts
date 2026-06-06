import type { TranslationProviderUserConfig } from "./selection";

export const TRANSLATION_PROVIDER_CONFIG_FIELD_KEYS = [
  "enabled",
  "transport",
  "baseUrl",
  "model",
  "prompt",
  "contextWindow",
  "contextWindowEnabled",
  "loadPolicy",
  "registryUrl",
  "apiKeyRef",
  "region",
] as const;

export type TranslationProviderConfigFieldKey =
  (typeof TRANSLATION_PROVIDER_CONFIG_FIELD_KEYS)[number];

export type TranslationProviderConfigFieldValue = string | boolean | number;

const TRANSLATION_PROVIDER_CONFIG_FIELD_KEY_SET = new Set<string>(
  TRANSLATION_PROVIDER_CONFIG_FIELD_KEYS,
);

export function isTranslationProviderConfigFieldKey(
  fieldKey: string,
): fieldKey is TranslationProviderConfigFieldKey {
  return TRANSLATION_PROVIDER_CONFIG_FIELD_KEY_SET.has(fieldKey);
}

export function getTranslationProviderConfigFieldValue(
  providerConfig: TranslationProviderUserConfig | undefined,
  fieldKey: string,
): TranslationProviderConfigFieldValue {
  switch (fieldKey) {
    case "enabled":
      return providerConfig?.enabled ?? false;
    case "transport":
      return providerConfig?.transport ?? "";
    case "baseUrl":
      return providerConfig?.baseUrl ?? "";
    case "model":
      return providerConfig?.model ?? "";
    case "prompt":
      return providerConfig?.prompt ?? "";
    case "contextWindow":
      return providerConfig?.contextWindow ?? "";
    case "contextWindowEnabled":
      return typeof providerConfig?.contextWindow === "number";
    case "loadPolicy":
      return providerConfig?.loadPolicy ?? "";
    case "registryUrl":
      return providerConfig?.registryUrl ?? "";
    case "apiKeyRef":
      return providerConfig?.apiKeyRef ?? "";
    case "region":
      return providerConfig?.region ?? "";
    default:
      return "";
  }
}

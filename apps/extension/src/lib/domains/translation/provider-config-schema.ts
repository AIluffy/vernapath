import type { ExecutionProviderLoadPolicy } from "~/lib/support/execution-providers/types";
import type { TranslationTransport } from "~/lib/domains/translation-runtime/index.js";

export type TranslationProviderConfigFieldType =
  | "boolean"
  | "text"
  | "textarea"
  | "url"
  | "transport"
  | "model"
  | "load-policy";

export interface TranslationProviderConfigFieldOption<T extends string = string> {
  value: T;
  label: string;
}

export interface TranslationProviderConfigField {
  key: string;
  type: TranslationProviderConfigFieldType;
  label: string;
  description: string;
  required?: boolean;
  placeholder?: string;
  options?: readonly TranslationProviderConfigFieldOption[];
}

function createConfigField(field: TranslationProviderConfigField): TranslationProviderConfigField {
  return field;
}

export const TRANSPORT_CONFIG_FIELD = createConfigField({
  key: "transport",
  type: "transport",
  label: "Transport",
  description: "Choose how this provider should be reached from the extension runtime.",
  options: [
    { value: "local-runtime" satisfies TranslationTransport, label: "Local Runtime" },
    { value: "browser-direct" satisfies TranslationTransport, label: "Browser Direct" },
    { value: "http-api" satisfies TranslationTransport, label: "HTTP API" },
  ],
});

export const BASE_URL_CONFIG_FIELD = createConfigField({
  key: "baseUrl",
  type: "url",
  label: "Base URL",
  description: "Base URL or endpoint used when this provider needs a reachable server.",
});

export const API_KEY_REF_CONFIG_FIELD = createConfigField({
  key: "apiKeyRef",
  type: "text",
  label: "API Key Ref",
  description:
    "Credential reference or provider-specific API key handle used when this translator requires authentication.",
});

export const REGION_CONFIG_FIELD = createConfigField({
  key: "region",
  type: "text",
  label: "Region",
  description: "Deployment region or resource region required by this provider.",
});

export const MODEL_CONFIG_FIELD = createConfigField({
  key: "model",
  type: "model",
  label: "Model",
  description: "Model identifier used when this provider requires an explicit model selection.",
});

export const PROMPT_CONFIG_FIELD = createConfigField({
  key: "prompt",
  type: "textarea",
  label: "Prompt",
  description: "System prompt used when this provider generates fallback translations.",
});

export const LOAD_POLICY_CONFIG_FIELD = createConfigField({
  key: "loadPolicy",
  type: "load-policy",
  label: "Load Policy",
  description: "Control whether the provider initializes eagerly, on selection, or manually.",
  options: [
    { value: "manual" satisfies ExecutionProviderLoadPolicy, label: "Manual" },
    { value: "on-select" satisfies ExecutionProviderLoadPolicy, label: "On Select" },
    { value: "eager" satisfies ExecutionProviderLoadPolicy, label: "Eager" },
  ],
});

export const REGISTRY_URL_CONFIG_FIELD = createConfigField({
  key: "registryUrl",
  type: "url",
  label: "Registry URL",
  description: "Remote registry used to discover and load provider language assets.",
});

import type { TranslationProviderDefinition } from "~/lib/domains/translation/provider-definitions";
import {
  API_KEY_REF_CONFIG_FIELD,
  BASE_URL_CONFIG_FIELD,
  REGION_CONFIG_FIELD,
} from "~/lib/domains/translation/provider-config-schema";

const ANYLANG_PROVIDER_FAMILY = "anylang";

export const CURATED_ANYLANG_PROVIDER_DEFINITIONS: readonly TranslationProviderDefinition[] = [
  {
    id: "google-translate-free",
    family: ANYLANG_PROVIDER_FAMILY,
    kind: "remote-service",
    defaultExecutionHost: "background",
    defaultConfig: {
      enabled: false,
      transport: "browser-direct",
      supportedTransports: ["browser-direct"],
    },
    configSchema: [],
    summary: {
      role: "No-key public fallback",
      providerClass: "Free Public Service",
      level: 3,
    },
    capabilities: {
      requiresConfiguredBaseUrl: false,
    },
  },
  {
    id: "microsoft-edge-free",
    family: ANYLANG_PROVIDER_FAMILY,
    kind: "remote-service",
    defaultExecutionHost: "background",
    defaultConfig: {
      enabled: false,
      transport: "browser-direct",
      supportedTransports: ["browser-direct"],
    },
    configSchema: [],
    summary: {
      role: "No-key public fallback",
      providerClass: "Free Public Service",
      level: 3,
    },
    capabilities: {
      requiresConfiguredBaseUrl: false,
    },
  },
  {
    id: "tartu-nlp",
    family: ANYLANG_PROVIDER_FAMILY,
    kind: "remote-service",
    defaultExecutionHost: "background",
    defaultConfig: {
      enabled: false,
      transport: "browser-direct",
      supportedTransports: ["browser-direct"],
    },
    configSchema: [],
    summary: {
      role: "No-key public fallback",
      providerClass: "Free Public Service",
      level: 3,
    },
    capabilities: {
      requiresConfiguredBaseUrl: false,
    },
  },
  {
    id: "microsoft-translator",
    family: ANYLANG_PROVIDER_FAMILY,
    kind: "remote-service",
    defaultExecutionHost: "background",
    defaultConfig: {
      enabled: false,
      transport: "http-api",
      supportedTransports: ["http-api"],
    },
    configSchema: [API_KEY_REF_CONFIG_FIELD, REGION_CONFIG_FIELD],
    summary: {
      role: "Curated remote fallback",
      providerClass: "Remote Service",
      level: 3,
    },
    capabilities: {
      requiresConfiguredBaseUrl: false,
    },
  },
  {
    id: "deepl",
    family: ANYLANG_PROVIDER_FAMILY,
    kind: "remote-service",
    defaultExecutionHost: "background",
    defaultConfig: {
      enabled: false,
      transport: "http-api",
      supportedTransports: ["http-api"],
      baseUrl: "",
    },
    configSchema: [API_KEY_REF_CONFIG_FIELD, BASE_URL_CONFIG_FIELD],
    summary: {
      role: "Curated remote fallback",
      providerClass: "Remote Service",
      level: 3,
    },
    capabilities: {
      requiresConfiguredBaseUrl: false,
    },
  },
  {
    id: "libretranslate",
    family: ANYLANG_PROVIDER_FAMILY,
    kind: "remote-service",
    defaultExecutionHost: "background",
    defaultConfig: {
      enabled: false,
      transport: "http-api",
      supportedTransports: ["browser-direct", "http-api"],
      baseUrl: "",
    },
    configSchema: [BASE_URL_CONFIG_FIELD],
    summary: {
      role: "Curated remote fallback",
      providerClass: "Remote Service",
      level: 3,
    },
    capabilities: {
      requiresConfiguredBaseUrl: false,
    },
  },
] as const;

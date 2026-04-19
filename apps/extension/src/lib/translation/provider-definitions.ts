import type {
  ExecutionProviderKind,
  ExecutionProviderLoadPolicy,
} from "~/lib/execution-providers/types";
import type {
  TranslationProviderCapabilityMap,
  TranslationProviderMeta,
  TranslationTransport,
} from "~/lib/translation-runtime/index.js";
import type { TranslationProviderConfigField } from "./provider-config-schema";
import {
  BASE_URL_CONFIG_FIELD,
  LOAD_POLICY_CONFIG_FIELD,
  MODEL_CONFIG_FIELD,
  REGISTRY_URL_CONFIG_FIELD,
  TRANSPORT_CONFIG_FIELD,
} from "./provider-config-schema";
import {
  ANYLANG_PROVIDER_FAMILY,
  TRANSLATION_PROVIDER_CAPABILITY_DEFAULT_ENABLED,
  TRANSLATION_PROVIDER_CAPABILITY_REQUIRES_CONFIGURED_BASE_URL,
} from "~/lib/translation/providers/anylang/base";

export type TranslationProviderFamily = string;
export type TranslationProviderExecutionHost = "background" | "offscreen";

export interface TranslationProviderDefinitionDefaultConfig {
  enabled?: boolean;
  transport?: TranslationTransport;
  baseUrl?: string;
  model?: string;
  loadPolicy?: ExecutionProviderLoadPolicy;
  registryUrl?: string;
}

export interface TranslationProviderDefinition {
  id: string;
  family: TranslationProviderFamily;
  kind: ExecutionProviderKind;
  defaultExecutionHost?: TranslationProviderExecutionHost;
  defaultConfig?: TranslationProviderDefinitionDefaultConfig;
  configSchema?: readonly TranslationProviderConfigField[];
  summary?: {
    role?: string;
    providerClass?: string;
    level?: 1 | 2 | 3;
  };
  capabilities?: {
    requiresConfiguredBaseUrl?: boolean;
    requiresConfiguredModel?: boolean;
    supportsInitialization?: boolean;
    supportsWarmup?: boolean;
    supportsRetry?: boolean;
  };
}

export const DEFAULT_OLLAMA_BASE_URL = "http://127.0.0.1:11434";
export const DEFAULT_LM_STUDIO_BASE_URL = "http://localhost:1234/v1";
export const DEFAULT_WEBLLM_MODEL = "Llama-3.2-1B-Instruct-q4f16_1-MLC";
export const DEFAULT_WASM_NMT_REGISTRY_URL = "https://bergamot.s3.amazonaws.com/models/index.json";

const BUILTIN_TRANSLATION_PROVIDER_DEFINITIONS: Record<string, TranslationProviderDefinition> = {
  ollama: {
    id: "ollama",
    family: "ai",
    kind: "local-server",
    defaultExecutionHost: "background",
    defaultConfig: {
      enabled: true,
      transport: "http-api",
      baseUrl: DEFAULT_OLLAMA_BASE_URL,
      model: "",
      loadPolicy: "on-select",
    },
    configSchema: [
      TRANSPORT_CONFIG_FIELD,
      BASE_URL_CONFIG_FIELD,
      MODEL_CONFIG_FIELD,
      LOAD_POLICY_CONFIG_FIELD,
    ],
    summary: {
      role: "Local server fallback",
      providerClass: "Local Server",
      level: 2,
    },
    capabilities: {
      requiresConfiguredBaseUrl: true,
      requiresConfiguredModel: true,
    },
  },
  webllm: {
    id: "webllm",
    family: "ai",
    kind: "browser-runtime",
    defaultExecutionHost: "offscreen",
    defaultConfig: {
      enabled: true,
      transport: "browser-direct",
      model: DEFAULT_WEBLLM_MODEL,
      loadPolicy: "manual",
    },
    configSchema: [TRANSPORT_CONFIG_FIELD, MODEL_CONFIG_FIELD, LOAD_POLICY_CONFIG_FIELD],
    summary: {
      role: "Browser runtime fallback",
      providerClass: "Browser Runtime",
      level: 3,
    },
    capabilities: {
      requiresConfiguredModel: true,
      supportsInitialization: true,
      supportsWarmup: true,
      supportsRetry: true,
    },
  },
  "wasm-nmt": {
    id: "wasm-nmt",
    family: "nmt",
    kind: "wasm-runtime",
    defaultExecutionHost: "offscreen",
    defaultConfig: {
      enabled: true,
      transport: "local-runtime",
      loadPolicy: "on-select",
      registryUrl: DEFAULT_WASM_NMT_REGISTRY_URL,
    },
    configSchema: [TRANSPORT_CONFIG_FIELD, LOAD_POLICY_CONFIG_FIELD, REGISTRY_URL_CONFIG_FIELD],
    summary: {
      role: "Offline baseline fallback",
      providerClass: "Offline Engine",
      level: 2,
    },
    capabilities: {
      supportsInitialization: true,
      supportsRetry: true,
    },
  },
  gateway: {
    id: "gateway",
    family: "ai",
    kind: "remote-service",
    defaultExecutionHost: "background",
    defaultConfig: {
      enabled: false,
      transport: "http-api",
      baseUrl: "",
      model: "",
    },
    configSchema: [TRANSPORT_CONFIG_FIELD, BASE_URL_CONFIG_FIELD, MODEL_CONFIG_FIELD],
    summary: {
      role: "Remote gateway fallback",
      providerClass: "Gateway",
      level: 3,
    },
    capabilities: {
      requiresConfiguredBaseUrl: true,
      requiresConfiguredModel: true,
    },
  },
  lmstudio: {
    id: "lmstudio",
    family: "ai",
    kind: "local-server",
    defaultExecutionHost: "background",
    defaultConfig: {
      enabled: false,
      transport: "http-api",
      baseUrl: DEFAULT_LM_STUDIO_BASE_URL,
      model: "",
    },
    configSchema: [TRANSPORT_CONFIG_FIELD, BASE_URL_CONFIG_FIELD, MODEL_CONFIG_FIELD],
    summary: {
      role: "Local OpenAI-compatible fallback",
      providerClass: "OpenAI-compatible",
      level: 2,
    },
    capabilities: {
      requiresConfiguredBaseUrl: true,
      requiresConfiguredModel: true,
    },
  },
  libretranslate: {
    id: "libretranslate",
    family: ANYLANG_PROVIDER_FAMILY,
    kind: "remote-service",
    defaultExecutionHost: "background",
    defaultConfig: {
      enabled: false,
      transport: "http-api",
      baseUrl: "",
    },
    configSchema: [TRANSPORT_CONFIG_FIELD, BASE_URL_CONFIG_FIELD],
    summary: {
      role: "Remote fallback adapter",
      providerClass: "Remote Service",
      level: 3,
    },
    capabilities: {
      requiresConfiguredBaseUrl: false,
    },
  },
  mock: {
    id: "mock",
    family: "test",
    kind: "mock",
    defaultExecutionHost: "background",
    defaultConfig: {
      enabled: true,
      transport: "local-runtime",
    },
    configSchema: [TRANSPORT_CONFIG_FIELD],
    summary: {
      role: "Deterministic test fallback",
      providerClass: "Provider",
      level: 1,
    },
  },
};

function getBooleanCapability(
  capabilities: TranslationProviderCapabilityMap | undefined,
  capability: string,
): boolean {
  return capabilities?.[capability] === true;
}

function inferProviderFamily(kind: ExecutionProviderKind, meta?: TranslationProviderMeta): string {
  const explicitFamily = meta?.capabilities?.providerFamily;
  if (typeof explicitFamily === "string" && explicitFamily.trim()) {
    return explicitFamily;
  }

  if (kind === "browser-runtime") {
    return "browser-runtime";
  }

  if (kind === "wasm-runtime") {
    return "wasm-runtime";
  }

  if (kind === "local-server") {
    return "local-server";
  }

  if (kind === "remote-service") {
    return "remote-service";
  }

  return "provider";
}

function inferProviderClass(kind: ExecutionProviderKind): string {
  if (kind === "browser-runtime") {
    return "Browser Runtime";
  }

  if (kind === "wasm-runtime") {
    return "Offline Engine";
  }

  if (kind === "local-server") {
    return "Local Server";
  }

  if (kind === "remote-service") {
    return "Remote Service";
  }

  return "Provider";
}

function inferProviderRole(kind: ExecutionProviderKind): string {
  if (kind === "browser-runtime") {
    return "Browser runtime fallback";
  }

  if (kind === "wasm-runtime") {
    return "Offline fallback";
  }

  if (kind === "local-server") {
    return "Local server fallback";
  }

  if (kind === "remote-service") {
    return "Remote fallback adapter";
  }

  return "Fallback provider";
}

export function getTranslationProviderDefinition(
  providerId: string,
): TranslationProviderDefinition | undefined {
  return BUILTIN_TRANSLATION_PROVIDER_DEFINITIONS[providerId];
}

export function listBuiltinTranslationProviderDefinitions(): TranslationProviderDefinition[] {
  return Object.values(BUILTIN_TRANSLATION_PROVIDER_DEFINITIONS);
}

export function inferTranslationProviderDefinition(input: {
  id: string;
  kind: ExecutionProviderKind;
  meta?: TranslationProviderMeta;
}): TranslationProviderDefinition {
  const builtin = getTranslationProviderDefinition(input.id);
  if (builtin) {
    return builtin;
  }

  const supportedTransports = input.meta?.supportedTransports ?? [];
  const canConfigureTransport = supportedTransports.length > 1;
  const configSchema: TranslationProviderConfigField[] = [];

  if (canConfigureTransport) {
    configSchema.push(TRANSPORT_CONFIG_FIELD);
  }

  if (
    input.kind === "local-server" ||
    input.kind === "remote-service" ||
    getBooleanCapability(
      input.meta?.capabilities,
      TRANSLATION_PROVIDER_CAPABILITY_REQUIRES_CONFIGURED_BASE_URL,
    )
  ) {
    configSchema.push(BASE_URL_CONFIG_FIELD);
  }

  if (input.kind === "browser-runtime" || input.kind === "local-server") {
    configSchema.push(MODEL_CONFIG_FIELD);
  }

  if (input.kind === "browser-runtime" || input.kind === "wasm-runtime") {
    configSchema.push(LOAD_POLICY_CONFIG_FIELD);
  }

  if (input.kind === "wasm-runtime") {
    configSchema.push(REGISTRY_URL_CONFIG_FIELD);
  }

  return {
    id: input.id,
    family: inferProviderFamily(input.kind, input.meta),
    kind: input.kind,
    defaultConfig: {
      enabled:
        input.meta?.capabilities?.[TRANSLATION_PROVIDER_CAPABILITY_DEFAULT_ENABLED] !== false,
      transport: input.meta?.recommendedTransport ?? input.meta?.transport,
    },
    summary: {
      role: inferProviderRole(input.kind),
      providerClass: inferProviderClass(input.kind),
      level: input.kind === "browser-runtime" || input.kind === "remote-service" ? 3 : 2,
    },
    capabilities: {
      requiresConfiguredBaseUrl:
        input.kind === "local-server" ||
        input.kind === "remote-service" ||
        getBooleanCapability(
          input.meta?.capabilities,
          TRANSLATION_PROVIDER_CAPABILITY_REQUIRES_CONFIGURED_BASE_URL,
        ),
      requiresConfiguredModel: input.kind === "browser-runtime" || input.kind === "local-server",
      supportsInitialization: input.kind === "browser-runtime" || input.kind === "wasm-runtime",
      supportsWarmup: input.kind === "browser-runtime",
      supportsRetry: input.kind === "browser-runtime" || input.kind === "wasm-runtime",
    },
    configSchema,
  };
}

export function providerSupportsConfigField(
  definition: TranslationProviderDefinition | undefined,
  key: TranslationProviderConfigField["key"],
): boolean {
  return Boolean(definition?.configSchema?.some((field) => field.key === key));
}

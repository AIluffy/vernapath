import type {
  ExecutionProviderKind,
  ExecutionProviderLoadPolicy,
} from "~/lib/support/execution-providers/types";
import type {
  TranslationProviderCapabilityMap,
  TranslationProviderMeta,
  TranslationTransport,
} from "~/lib/domains/translation-runtime/index.js";
import type { TranslationProviderConfigField } from "./provider-config-schema";
import {
  BASE_URL_CONFIG_FIELD,
  LOAD_POLICY_CONFIG_FIELD,
  MODEL_CONFIG_FIELD,
  PROMPT_CONFIG_FIELD,
  REGISTRY_URL_CONFIG_FIELD,
  TRANSPORT_CONFIG_FIELD,
} from "./provider-config-schema";
import { CURATED_ANYLANG_PROVIDER_DEFINITIONS } from "./provider-catalog/anylang";
import {
  TRANSLATION_PROVIDER_CAPABILITY_DEFAULT_ENABLED,
  TRANSLATION_PROVIDER_CAPABILITY_REQUIRES_CONFIGURED_BASE_URL,
} from "~/lib/domains/translation/providers/anylang/base";

export type TranslationProviderFamily = string;
export type TranslationProviderExecutionHost = "background" | "offscreen";
export type TranslationProviderGroupId =
  | "local-llm"
  | "offline"
  | "remote-api"
  | "remote-llm"
  | "developer";

export interface TranslationProviderPresentation {
  groupId: TranslationProviderGroupId;
  groupLabel: string;
  groupDescription: string;
  sortOrder: number;
}

export interface TranslationProviderDefinitionDefaultConfig {
  enabled?: boolean;
  transport?: TranslationTransport;
  supportedTransports?: readonly TranslationTransport[];
  baseUrl?: string;
  model?: string;
  prompt?: string;
  contextWindow?: number;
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
  presentation?: TranslationProviderPresentation;
  capabilities?: {
    requiresConfiguredBaseUrl?: boolean;
    requiresConfiguredModel?: boolean;
    supportsInitialization?: boolean;
    supportsWarmup?: boolean;
    supportsRetry?: boolean;
  };
}

export const DEFAULT_OLLAMA_BASE_URL = "http://localhost:11434";
export const DEFAULT_LM_STUDIO_BASE_URL = "http://localhost:1234/api/v1";
export const DEFAULT_WEBLLM_MODEL = "Qwen2.5-1.5B-Instruct-q4f16_1-MLC";
export const GEMINI_NANO_WEBLLM_MODEL = "gemini-nano";
export const DEFAULT_WEBLLM_TRANSLATION_PROMPT =
  "Translate the user-provided text only. Return only the translated result, with no explanation, labels, quotes, or repeated input.";
export const DEFAULT_WASM_NMT_REGISTRY_URL = "https://bergamot.s3.amazonaws.com/models/index.json";

export const TRANSLATION_PROVIDER_GROUPS: Record<
  TranslationProviderGroupId,
  Omit<TranslationProviderPresentation, "sortOrder"> & { sortOrder: number }
> = {
  "local-llm": {
    groupId: "local-llm",
    groupLabel: "Local LLM",
    groupDescription: "Local model providers that keep translation work on this device.",
    sortOrder: 10,
  },
  offline: {
    groupId: "offline",
    groupLabel: "Offline",
    groupDescription: "Offline translation engines with no hosted model dependency.",
    sortOrder: 20,
  },
  "remote-api": {
    groupId: "remote-api",
    groupLabel: "Remote APIs",
    groupDescription: "Hosted translation APIs and curated translation services.",
    sortOrder: 30,
  },
  "remote-llm": {
    groupId: "remote-llm",
    groupLabel: "Remote LLM",
    groupDescription: "Hosted LLM gateway providers configured by endpoint and model.",
    sortOrder: 40,
  },
  developer: {
    groupId: "developer",
    groupLabel: "Developer",
    groupDescription: "Developer and test providers for validating fallback behavior.",
    sortOrder: 50,
  },
};

function createProviderPresentation(
  groupId: TranslationProviderGroupId,
  sortOffset = 0,
): TranslationProviderPresentation {
  const group = TRANSLATION_PROVIDER_GROUPS[groupId];
  return {
    ...group,
    sortOrder: group.sortOrder + sortOffset,
  };
}

const BUILTIN_TRANSLATION_PROVIDER_DEFINITIONS: Record<string, TranslationProviderDefinition> = {
  ollama: {
    id: "ollama",
    family: "ai",
    kind: "local-server",
    defaultExecutionHost: "background",
    defaultConfig: {
      enabled: true,
      transport: "http-api",
      supportedTransports: ["http-api"],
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
    presentation: createProviderPresentation("local-llm", 10),
    capabilities: {
      requiresConfiguredBaseUrl: true,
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
      supportedTransports: ["browser-direct"],
      model: DEFAULT_WEBLLM_MODEL,
      prompt: DEFAULT_WEBLLM_TRANSLATION_PROMPT,
      loadPolicy: "manual",
    },
    configSchema: [
      TRANSPORT_CONFIG_FIELD,
      MODEL_CONFIG_FIELD,
      LOAD_POLICY_CONFIG_FIELD,
      PROMPT_CONFIG_FIELD,
    ],
    summary: {
      role: "Browser runtime fallback",
      providerClass: "Browser Runtime",
      level: 3,
    },
    presentation: createProviderPresentation("local-llm", 20),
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
      supportedTransports: ["local-runtime"],
      loadPolicy: "on-select",
      registryUrl: DEFAULT_WASM_NMT_REGISTRY_URL,
    },
    configSchema: [TRANSPORT_CONFIG_FIELD, LOAD_POLICY_CONFIG_FIELD, REGISTRY_URL_CONFIG_FIELD],
    summary: {
      role: "Offline baseline fallback",
      providerClass: "Offline Engine",
      level: 2,
    },
    presentation: createProviderPresentation("offline", 10),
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
      supportedTransports: ["http-api"],
      baseUrl: "",
      model: "",
    },
    configSchema: [TRANSPORT_CONFIG_FIELD, BASE_URL_CONFIG_FIELD, MODEL_CONFIG_FIELD],
    summary: {
      role: "Remote gateway fallback",
      providerClass: "Gateway",
      level: 3,
    },
    presentation: createProviderPresentation("remote-llm", 10),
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
      supportedTransports: ["http-api"],
      baseUrl: DEFAULT_LM_STUDIO_BASE_URL,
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
    presentation: createProviderPresentation("local-llm", 30),
    capabilities: {
      requiresConfiguredBaseUrl: true,
      requiresConfiguredModel: true,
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
      supportedTransports: ["local-runtime"],
    },
    configSchema: [TRANSPORT_CONFIG_FIELD],
    summary: {
      role: "Deterministic test fallback",
      providerClass: "Provider",
      level: 1,
    },
    presentation: createProviderPresentation("developer", 10),
  },
};

for (const definition of CURATED_ANYLANG_PROVIDER_DEFINITIONS) {
  BUILTIN_TRANSLATION_PROVIDER_DEFINITIONS[definition.id] = definition;
}

function getBooleanCapability(
  capabilities: TranslationProviderCapabilityMap | undefined,
  capability: string,
): boolean {
  return capabilities?.[capability] === true;
}

interface InferredProviderKindMeta {
  family: string;
  providerClass: string;
  role: string;
}

const DEFAULT_INFERRED_PROVIDER_KIND_META: InferredProviderKindMeta = {
  family: "provider",
  providerClass: "Provider",
  role: "Fallback provider",
};

const INFERRED_PROVIDER_KIND_META: Partial<
  Record<ExecutionProviderKind, InferredProviderKindMeta>
> = {
  "browser-runtime": {
    family: "browser-runtime",
    providerClass: "Browser Runtime",
    role: "Browser runtime fallback",
  },
  "wasm-runtime": {
    family: "wasm-runtime",
    providerClass: "Offline Engine",
    role: "Offline fallback",
  },
  "local-server": {
    family: "local-server",
    providerClass: "Local Server",
    role: "Local server fallback",
  },
  "remote-service": {
    family: "remote-service",
    providerClass: "Remote Service",
    role: "Remote fallback adapter",
  },
};

function getInferredProviderKindMeta(kind: ExecutionProviderKind): InferredProviderKindMeta {
  return INFERRED_PROVIDER_KIND_META[kind] ?? DEFAULT_INFERRED_PROVIDER_KIND_META;
}

function inferProviderFamily(kind: ExecutionProviderKind, meta?: TranslationProviderMeta): string {
  const explicitFamily = meta?.capabilities?.providerFamily;
  if (typeof explicitFamily === "string" && explicitFamily.trim()) {
    return explicitFamily;
  }

  return getInferredProviderKindMeta(kind).family;
}

function inferProviderClass(kind: ExecutionProviderKind): string {
  return getInferredProviderKindMeta(kind).providerClass;
}

function inferProviderRole(kind: ExecutionProviderKind): string {
  return getInferredProviderKindMeta(kind).role;
}

function normalizeSupportedTransports(
  transport: TranslationTransport | undefined,
  supportedTransports: readonly TranslationTransport[] | undefined,
): TranslationTransport[] | undefined {
  const transports = [...(supportedTransports ?? []), ...(transport ? [transport] : [])];
  const normalized = transports.filter(
    (candidate, index, collection) => collection.indexOf(candidate) === index,
  );

  return normalized.length > 0 ? normalized : undefined;
}

export function getTranslationProviderDefinition(
  providerId: string,
): TranslationProviderDefinition | undefined {
  return BUILTIN_TRANSLATION_PROVIDER_DEFINITIONS[providerId];
}

export function listBuiltinTranslationProviderDefinitions(): TranslationProviderDefinition[] {
  return Object.values(BUILTIN_TRANSLATION_PROVIDER_DEFINITIONS);
}

function inferProviderGroupId(
  definition: TranslationProviderDefinition,
): TranslationProviderGroupId {
  if (definition.kind === "mock" || definition.family === "test") {
    return "developer";
  }

  if (definition.kind === "wasm-runtime" || definition.family === "nmt") {
    return "offline";
  }

  if (definition.kind === "local-server" || definition.kind === "browser-runtime") {
    return "local-llm";
  }

  return "remote-api";
}

export function getTranslationProviderPresentation(
  definition: TranslationProviderDefinition | undefined,
): TranslationProviderPresentation | undefined {
  if (!definition) {
    return undefined;
  }

  return definition.presentation ?? createProviderPresentation(inferProviderGroupId(definition));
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
      supportedTransports: normalizeSupportedTransports(
        input.meta?.recommendedTransport ?? input.meta?.transport,
        input.meta?.supportedTransports,
      ),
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

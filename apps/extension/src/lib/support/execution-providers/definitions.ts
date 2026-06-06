import {
  createTranslationProviderMeta,
  type TranslationProviderCapabilityMap,
  type TranslationProviderMeta,
  type TranslationTransport,
} from "~/lib/domains/translation-runtime/index.js";
import {
  API_KEY_REF_CONFIG_FIELD,
  BASE_URL_CONFIG_FIELD,
  LOAD_POLICY_CONFIG_FIELD,
  MODEL_CONFIG_FIELD,
  PROMPT_CONFIG_FIELD,
  REGION_CONFIG_FIELD,
  REGISTRY_URL_CONFIG_FIELD,
  TRANSPORT_CONFIG_FIELD,
  type TranslationProviderConfigField,
} from "~/lib/domains/translation/provider-config-schema";
import type {
  ExecutionCapability,
  ExecutionProviderKind,
  ExecutionProviderLoadPolicy,
} from "./types";

const PROVIDER_CAPABILITY_DEFAULT_ENABLED = "defaultEnabled";
const PROVIDER_CAPABILITY_EXPERIMENTAL = "experimental";
const PROVIDER_CAPABILITY_REQUIRES_CONFIGURED_BASE_URL = "requiresConfiguredBaseUrl";
const PROVIDER_CAPABILITY_REQUIRES_EXPLICIT_ENABLEMENT = "requiresExplicitEnablement";
const PROVIDER_CAPABILITY_REQUIRES_API_KEY = "requiresApiKey";
const PROVIDER_CAPABILITY_REQUIRES_REGION = "requiresRegion";
const PROVIDER_CAPABILITY_USE_HTTP_API_WITH_BASE_URL = "useHttpApiWithBaseUrl";
const ANYLANG_PROVIDER_FAMILY = "anylang";

type ExecutionProviderFamily = string;
export type ExecutionProviderExecutionHost = "background" | "offscreen";
export type ExecutionProviderGroupId = "local-llm" | "offline" | "remote-api" | "remote-llm";

export interface ExecutionProviderPresentation {
  groupId: ExecutionProviderGroupId;
  groupLabel: string;
  groupDescription: string;
  sortOrder: number;
}

export interface ExecutionProviderDefinitionDefaultConfig {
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

export interface ExecutionProviderDefinition {
  id: string;
  family: ExecutionProviderFamily;
  kind: ExecutionProviderKind;
  meta: TranslationProviderMeta;
  executionCapabilities: readonly ExecutionCapability[];
  defaultExecutionHost?: ExecutionProviderExecutionHost;
  defaultConfig?: ExecutionProviderDefinitionDefaultConfig;
  configSchema?: readonly TranslationProviderConfigField[];
  summary?: {
    role?: string;
    providerClass?: string;
    level?: 1 | 2 | 3;
  };
  presentation?: ExecutionProviderPresentation;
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
const DEFAULT_WASM_NMT_REGISTRY_URL = "https://bergamot.s3.amazonaws.com/models/index.json";

export const EXECUTION_PROVIDER_GROUPS: Record<
  ExecutionProviderGroupId,
  Omit<ExecutionProviderPresentation, "sortOrder"> & { sortOrder: number }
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
};

function createProviderPresentation(
  groupId: ExecutionProviderGroupId,
  sortOffset = 0,
): ExecutionProviderPresentation {
  const group = EXECUTION_PROVIDER_GROUPS[groupId];
  return {
    ...group,
    sortOrder: group.sortOrder + sortOffset,
  };
}

function createAnylangCapabilities(
  capabilities: TranslationProviderCapabilityMap,
): TranslationProviderCapabilityMap {
  return {
    providerFamily: ANYLANG_PROVIDER_FAMILY,
    ...capabilities,
  };
}

function createDefinition(
  definition: Omit<ExecutionProviderDefinition, "meta"> & {
    meta: Parameters<typeof createTranslationProviderMeta>[0];
  },
): ExecutionProviderDefinition {
  return {
    ...definition,
    meta: createTranslationProviderMeta(definition.meta),
  };
}

const BUILTIN_EXECUTION_PROVIDER_DEFINITIONS: Record<string, ExecutionProviderDefinition> = {
  ollama: createDefinition({
    id: "ollama",
    family: "ai",
    kind: "local-server",
    meta: {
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
    },
    executionCapabilities: ["translate-text", "generate-text", "structured-detect"],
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
  }),
  webllm: createDefinition({
    id: "webllm",
    family: "ai",
    kind: "browser-runtime",
    meta: {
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
    },
    executionCapabilities: ["translate-text", "generate-text", "structured-detect"],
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
  }),
  "wasm-nmt": createDefinition({
    id: "wasm-nmt",
    family: "nmt",
    kind: "wasm-runtime",
    meta: {
      id: "wasm-nmt",
      label: "WASM NMT",
      description:
        "Lightweight offline translation baseline that provides a deterministic in-browser fallback before heavier model providers.",
      transport: "local-runtime",
      capabilities: {
        deterministic: true,
        offline: true,
      },
    },
    executionCapabilities: ["translate-text", "translate-batch"],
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
  }),
  "google-translate-free": createDefinition({
    id: "google-translate-free",
    family: ANYLANG_PROVIDER_FAMILY,
    kind: "remote-service",
    meta: {
      id: "google-translate-free",
      label: "Google Translate Free",
      description:
        "No-key anylang translator backed by Google Translate's token-free public endpoint. Marked experimental because public endpoint behavior and limits can change.",
      transport: "browser-direct",
      supportedTransports: ["browser-direct"],
      recommendedTransport: "browser-direct",
      capabilities: createAnylangCapabilities({
        [PROVIDER_CAPABILITY_DEFAULT_ENABLED]: false,
        [PROVIDER_CAPABILITY_EXPERIMENTAL]: true,
        [PROVIDER_CAPABILITY_REQUIRES_EXPLICIT_ENABLEMENT]: true,
        freeService: true,
        publicEndpoint: true,
      }),
    },
    executionCapabilities: ["translate-text", "translate-batch"],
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
  }),
  "microsoft-edge-free": createDefinition({
    id: "microsoft-edge-free",
    family: ANYLANG_PROVIDER_FAMILY,
    kind: "remote-service",
    meta: {
      id: "microsoft-edge-free",
      label: "Microsoft Edge Free",
      description:
        "No-key anylang translator backed by the Microsoft Edge free public translation endpoint, distinct from the Azure-key Microsoft Translator API provider.",
      transport: "browser-direct",
      supportedTransports: ["browser-direct"],
      recommendedTransport: "browser-direct",
      capabilities: createAnylangCapabilities({
        [PROVIDER_CAPABILITY_DEFAULT_ENABLED]: false,
        [PROVIDER_CAPABILITY_EXPERIMENTAL]: true,
        [PROVIDER_CAPABILITY_REQUIRES_EXPLICIT_ENABLEMENT]: true,
        freeService: true,
        publicEndpoint: true,
      }),
    },
    executionCapabilities: ["translate-text", "translate-batch"],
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
  }),
  "tartu-nlp": createDefinition({
    id: "tartu-nlp",
    family: ANYLANG_PROVIDER_FAMILY,
    kind: "remote-service",
    meta: {
      id: "tartu-nlp",
      label: "TartuNLP",
      description:
        "No-key anylang translator backed by the TartuNLP public endpoint. Language coverage is narrow and the service has strict rate limits.",
      transport: "browser-direct",
      supportedTransports: ["browser-direct"],
      recommendedTransport: "browser-direct",
      capabilities: createAnylangCapabilities({
        [PROVIDER_CAPABILITY_DEFAULT_ENABLED]: false,
        [PROVIDER_CAPABILITY_EXPERIMENTAL]: true,
        [PROVIDER_CAPABILITY_REQUIRES_EXPLICIT_ENABLEMENT]: true,
        freeService: true,
        publicEndpoint: true,
      }),
    },
    executionCapabilities: ["translate-text", "translate-batch"],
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
  }),
  "microsoft-translator": createDefinition({
    id: "microsoft-translator",
    family: ANYLANG_PROVIDER_FAMILY,
    kind: "remote-service",
    meta: {
      id: "microsoft-translator",
      label: "Microsoft Translator",
      description:
        "Curated anylang translator backed by the Microsoft Translator Text API over a configured Azure region.",
      transport: "http-api",
      supportedTransports: ["http-api"],
      recommendedTransport: "http-api",
      setupRequirements: [
        {
          id: "microsoft-translator-api-key-ref",
          label: "API key reference",
          description:
            "Provide the Microsoft Translator credential reference used to mint access tokens for Azure translation requests.",
        },
        {
          id: "microsoft-translator-region",
          label: "Azure region",
          description: "Set the Azure Translator region that owns the configured credential.",
        },
      ],
      capabilities: createAnylangCapabilities({
        [PROVIDER_CAPABILITY_DEFAULT_ENABLED]: false,
        [PROVIDER_CAPABILITY_REQUIRES_API_KEY]: true,
        [PROVIDER_CAPABILITY_REQUIRES_EXPLICIT_ENABLEMENT]: true,
        [PROVIDER_CAPABILITY_REQUIRES_REGION]: true,
      }),
    },
    executionCapabilities: ["translate-text", "translate-batch"],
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
  }),
  deepl: createDefinition({
    id: "deepl",
    family: ANYLANG_PROVIDER_FAMILY,
    kind: "remote-service",
    meta: {
      id: "deepl",
      label: "DeepL",
      description:
        "Curated anylang translator backed by the DeepL translation API with optional custom base URL routing.",
      transport: "http-api",
      supportedTransports: ["http-api"],
      recommendedTransport: "http-api",
      setupRequirements: [
        {
          id: "deepl-api-key-ref",
          label: "API key reference",
          description:
            "Provide the DeepL API credential reference used for authenticated translation calls.",
        },
        {
          id: "deepl-base-url",
          label: "Optional DeepL base URL",
          description:
            "Leave empty to use the standard DeepL host inferred from the API key, or set a compatible gateway URL.",
          required: false,
        },
      ],
      capabilities: createAnylangCapabilities({
        [PROVIDER_CAPABILITY_DEFAULT_ENABLED]: false,
        [PROVIDER_CAPABILITY_REQUIRES_API_KEY]: true,
        [PROVIDER_CAPABILITY_REQUIRES_EXPLICIT_ENABLEMENT]: true,
      }),
    },
    executionCapabilities: ["translate-text", "translate-batch"],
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
  }),
  libretranslate: createDefinition({
    id: "libretranslate",
    family: ANYLANG_PROVIDER_FAMILY,
    kind: "remote-service",
    meta: {
      id: "libretranslate",
      label: "LibreTranslate",
      description:
        "Curated anylang translator adapter that can call a public LibreTranslate instance directly or a configured endpoint.",
      transport: "browser-direct",
      supportedTransports: ["browser-direct", "http-api"],
      recommendedTransport: "http-api",
      setupRequirements: [
        {
          id: "libretranslate-enable",
          label: "Explicit provider enablement",
          description:
            "LibreTranslate stays off by default until you explicitly allow remote translation providers.",
        },
        {
          id: "libretranslate-endpoint",
          label: "LibreTranslate endpoint or gateway",
          description:
            "Browser-direct can use a public instance when CORS/CSP allows it. Configure a base URL when direct browser access is blocked.",
          required: false,
        },
      ],
      capabilities: createAnylangCapabilities({
        [PROVIDER_CAPABILITY_DEFAULT_ENABLED]: false,
        [PROVIDER_CAPABILITY_REQUIRES_EXPLICIT_ENABLEMENT]: true,
        [PROVIDER_CAPABILITY_USE_HTTP_API_WITH_BASE_URL]: true,
      }),
    },
    executionCapabilities: ["translate-text", "translate-batch"],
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
  }),
  gateway: createDefinition({
    id: "gateway",
    family: "ai",
    kind: "remote-service",
    meta: {
      id: "gateway",
      label: "AI Gateway",
      description:
        "Remote AI gateway provider for explicitly configured hosted models over http-api transport.",
      transport: "http-api",
      recommendedTransport: "http-api",
      setupRequirements: [
        {
          id: "gateway-base-url",
          label: "Gateway base URL",
          description:
            "Provide the compatible gateway base URL that will receive remote model requests.",
        },
        {
          id: "gateway-model",
          label: "Gateway model",
          description: "Enter the hosted gateway model id to use for fallback translation.",
        },
      ],
      capabilities: {
        defaultEnabled: false,
      },
    },
    executionCapabilities: [
      "translate-text",
      "translate-batch",
      "generate-text",
      "structured-detect",
    ],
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
  }),
  lmstudio: createDefinition({
    id: "lmstudio",
    family: "ai",
    kind: "local-server",
    meta: {
      id: "lmstudio",
      label: "LM Studio",
      description:
        "Local OpenAI-compatible server provider configured through a manual endpoint and model.",
      transport: "http-api",
      setupRequirements: [
        {
          id: "lmstudio-endpoint",
          label: "LM Studio endpoint",
          description: "Enable the local LM Studio server and confirm the endpoint value.",
        },
        {
          id: "lmstudio-model",
          label: "LM Studio model",
          description:
            "Enter the local model id that LM Studio should run for fallback translation.",
        },
      ],
      capabilities: {
        localServer: true,
        defaultEnabled: false,
      },
    },
    executionCapabilities: ["translate-text", "generate-text", "structured-detect"],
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
  }),
};

const BUILTIN_EXECUTION_PROVIDER_ORDER = [
  "ollama",
  "wasm-nmt",
  "webllm",
  "google-translate-free",
  "microsoft-edge-free",
  "tartu-nlp",
  "microsoft-translator",
  "deepl",
  "libretranslate",
  "lmstudio",
  "gateway",
] as const;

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
  role: "Translation provider",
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

function inferProviderGroupId(
  definition: Pick<ExecutionProviderDefinition, "family" | "kind">,
): ExecutionProviderGroupId {
  if (definition.kind === "wasm-runtime" || definition.family === "nmt") {
    return "offline";
  }

  if (definition.kind === "local-server" || definition.kind === "browser-runtime") {
    return "local-llm";
  }

  return "remote-api";
}

export function getExecutionProviderPresentation(
  definition: Pick<ExecutionProviderDefinition, "family" | "kind" | "presentation"> | undefined,
): ExecutionProviderPresentation | undefined {
  if (!definition) {
    return undefined;
  }

  return definition.presentation ?? createProviderPresentation(inferProviderGroupId(definition));
}

export function getExecutionProviderDefinition(
  providerId: string,
): ExecutionProviderDefinition | undefined {
  return BUILTIN_EXECUTION_PROVIDER_DEFINITIONS[providerId];
}

export function listBuiltinExecutionProviderDefinitions(): ExecutionProviderDefinition[] {
  return BUILTIN_EXECUTION_PROVIDER_ORDER.map((providerId) => {
    const definition = getExecutionProviderDefinition(providerId);
    if (!definition) {
      throw new Error(`Missing ordered execution provider definition for ${providerId}.`);
    }

    return definition;
  });
}

export function inferExecutionProviderDefinition(input: {
  id: string;
  kind: ExecutionProviderKind;
  meta?: TranslationProviderMeta;
  executionCapabilities?: readonly ExecutionCapability[];
}): ExecutionProviderDefinition {
  const builtin = getExecutionProviderDefinition(input.id);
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
    getBooleanCapability(input.meta?.capabilities, PROVIDER_CAPABILITY_REQUIRES_CONFIGURED_BASE_URL)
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

  const inferredMeta = input.meta ?? {
    id: input.id,
    label: input.id,
    description: `${input.id} execution provider metadata is inferred from its runtime shape.`,
    transport: "http-api",
  };

  return {
    id: input.id,
    family: inferProviderFamily(input.kind, input.meta),
    kind: input.kind,
    meta: inferredMeta,
    executionCapabilities: input.executionCapabilities ?? [],
    defaultConfig: {
      enabled: input.meta?.capabilities?.[PROVIDER_CAPABILITY_DEFAULT_ENABLED] !== false,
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
          PROVIDER_CAPABILITY_REQUIRES_CONFIGURED_BASE_URL,
        ),
      requiresConfiguredModel: input.kind === "browser-runtime" || input.kind === "local-server",
      supportsInitialization: input.kind === "browser-runtime" || input.kind === "wasm-runtime",
      supportsWarmup: input.kind === "browser-runtime",
      supportsRetry: input.kind === "browser-runtime" || input.kind === "wasm-runtime",
    },
    configSchema,
  };
}

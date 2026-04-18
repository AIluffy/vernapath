import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

interface TestTranslationProviderStatus {
  id: string;
  kind: string;
  label: string;
  description: string;
  transport: string;
  state: string;
  available: boolean;
  detail: string;
  checkedAt: string;
}

const providerState = vi.hoisted(() => ({
  providers: {
    ollama: {
      id: "ollama",
      kind: "local-server",
      meta: {
        label: "Ollama",
        description: "Local server provider.",
        transport: "http-api",
        capabilities: {},
      },
    },
    "wasm-nmt": {
      id: "wasm-nmt",
      kind: "wasm-runtime",
      meta: {
        label: "WASM NMT",
        description: "Offline provider.",
        transport: "local-runtime",
        capabilities: {},
      },
    },
    webllm: {
      id: "webllm",
      kind: "browser-runtime",
      meta: {
        label: "WebLLM",
        description: "Browser runtime provider.",
        transport: "browser-direct",
        capabilities: {},
      },
    },
    libretranslate: {
      id: "libretranslate",
      kind: "remote-service",
      meta: {
        label: "LibreTranslate",
        description: "Remote provider.",
        transport: "browser-direct",
        supportedTransports: ["browser-direct", "http-api"],
        capabilities: {
          providerFamily: "anylang",
        },
      },
    },
    lmstudio: {
      id: "lmstudio",
      kind: "local-server",
      meta: {
        label: "LM Studio",
        description: "Local OpenAI-compatible provider.",
        transport: "http-api",
        supportedTransports: ["http-api"],
        capabilities: {
          localServer: true,
          defaultEnabled: false,
        },
      },
    },
    gateway: {
      id: "gateway",
      kind: "remote-service",
      meta: {
        label: "AI Gateway",
        description: "Remote gateway provider.",
        transport: "http-api",
        supportedTransports: ["http-api"],
        capabilities: {
          defaultEnabled: false,
        },
      },
    },
  },
}));

const routeTestState = vi.hoisted(() => {
  const statuses = new Map<string, TestTranslationProviderStatus>();

  return {
    statuses,
    getManagedTranslationProviderStatus: vi.fn(
      async (providerId: string, _settings: unknown, context: { transport?: string } = {}) => {
        const status = statuses.get(providerId);
        if (!status) {
          throw new Error(`Missing mock status for ${providerId}`);
        }

        return {
          ...status,
          transport: context.transport ?? status.transport,
        };
      },
    ),
  };
});

const BASE_PROVIDER_SETTINGS: Record<string, Record<string, unknown>> = {
  ollama: { enabled: true, transport: "http-api", baseUrl: "http://127.0.0.1:11434" },
  "wasm-nmt": { enabled: true, transport: "local-runtime" },
  webllm: { enabled: true, transport: "browser-direct" },
  libretranslate: { enabled: false, transport: "browser-direct" },
  lmstudio: {
    enabled: false,
    transport: "http-api",
    baseUrl: "http://localhost:1234/v1",
    model: "",
  },
  gateway: { enabled: false, transport: "http-api", baseUrl: "", model: "" },
};

function createSettings(
  overrides: Partial<{
    nativeFirst: boolean;
    startupMode: "auto" | "lite" | "enhanced";
    preferOllama: boolean;
    preferOfflineFallback: boolean;
    preferredFallbackProvider: string;
    providerPriorityOrder: string[];
    providerSettings: Record<string, Record<string, unknown>>;
  }> = {},
): any {
  const {
    providerSettings: providerSettingsOverride,
    providerPriorityOrder: providerPriorityOrderOverride,
    preferredFallbackProvider: preferredFallbackProviderOverride,
    ...restOverrides
  } = overrides;
  const providerSettings: Record<string, Record<string, unknown>> = {
    ...BASE_PROVIDER_SETTINGS,
    ...providerSettingsOverride,
  };
  const providerPriorityOrder = providerPriorityOrderOverride ?? [
    "ollama",
    "wasm-nmt",
    "webllm",
    "libretranslate",
    "gateway",
  ];
  const preferredProviderId = preferredFallbackProviderOverride ?? "ollama";
  const executionProviderOrder = [
    preferredProviderId,
    ...providerPriorityOrder.filter(
      (providerId, index, collection) =>
        providerId !== preferredProviderId && collection.indexOf(providerId) === index,
    ),
  ];

  return {
    nativeFirst: true,
    startupMode: "auto",
    preferOllama: true,
    preferOfflineFallback: false,
    preferredFallbackProvider: preferredProviderId,
    executionProviderOrder,
    providerPriorityOrder,
    themePreference: "system",
    sourceLanguage: "auto",
    defaultTargetLanguage: "zh-CN",
    defaultMode: "balanced",
    autoSwitchToDefaultLanguage: true,
    defaultPageBehavior: "unavailable-only",
    showFloatingSwitcher: true,
    disabledRecipeHosts: [],
    debug: false,
    debugEnabledActions: [],
    defaultFallbackProvider: "ollama",
    ollamaBaseUrl: "http://127.0.0.1:11434",
    preferredOllamaModel: "",
    ollamaAutoDetect: true,
    enableSiteRecipeCache: true,
    webllmEnabled: true,
    webllmAutoWarmup: false,
    preferredWebllmModel: "Llama-3.2-1B-Instruct-q4f16_1-MLC",
    wasmNmtEnabled: true,
    wasmNmtAutoInitialize: true,
    detectionStrictness: "balanced",
    localeNormalizationStrategy: "smart",
    llmRecipeAssistEnabled: true,
    recipeCacheEnabled: true,
    recipeCacheTtlHours: 168,
    minConfidenceForSkippingLlm: 0.74,
    autoVerify: false,
    autoFallback: true,
    qualityStrategy: "balanced",
    maxRetry: 2,
    allowRecipeAutoPromote: true,
    diagnosticsEnabled: true,
    performanceTracingEnabled: true,
    cacheEnabled: true,
    translationCacheEnabled: true,
    ollamaHealthCheckIntervalMinutes: 5,
    maxRecentLogs: 20,
    maxCacheEntries: 200,
    ...restOverrides,
    providerSettings,
    executionProviderSettings: providerSettings,
  };
}

function createStatus(
  overrides: Partial<TestTranslationProviderStatus>,
): TestTranslationProviderStatus {
  return {
    id: "ollama",
    kind: "local-server",
    label: "Provider",
    description: "",
    transport: "local-runtime",
    state: "ready",
    available: true,
    detail: "Provider is ready.",
    checkedAt: new Date().toISOString(),
    ...overrides,
  };
}

vi.mock("~/lib/language/normalization/locale-matcher", () => ({
  matchLocaleLoose: vi.fn((targetLanguage: string, candidates: string[]) => {
    const normalizedTarget = targetLanguage.toLowerCase();
    return (
      candidates.find((candidate) => candidate.toLowerCase() === normalizedTarget) ??
      candidates.find((candidate) => candidate.toLowerCase().split("-")[0] === normalizedTarget)
    );
  }),
}));

vi.mock("~/lib/translation/providers/base", () => ({
  getTranslationProviderById: vi.fn(
    (providerId: keyof typeof providerState.providers) =>
      providerState.providers[providerId] ?? null,
  ),
  getTranslationProviderSelectionLabel: vi.fn(
    (providerId: keyof typeof providerState.providers) =>
      providerState.providers[providerId]?.meta.label,
  ),
  listRegisteredTranslationProviderIds: vi.fn(() => Object.keys(providerState.providers)),
}));

vi.mock("~/lib/runtime/feature-flags", () => ({
  filterRuntimeProviderIds: vi.fn((providerIds: string[]) => providerIds),
  isRuntimeProviderEnabled: vi.fn((providerId: string) => providerId in providerState.providers),
}));

vi.mock("~/lib/storage/settings", () => ({
  getEnabledProviderPriorityOrder: vi.fn((settings: ReturnType<typeof createSettings>) =>
    (settings.executionProviderOrder ?? settings.providerPriorityOrder).filter(
      (providerId: string) =>
        (settings.executionProviderSettings ?? settings.providerSettings)[providerId]?.enabled !==
        false,
    ),
  ),
  getPreferredExecutionProviderId: vi.fn(
    (settings: ReturnType<typeof createSettings>) =>
      settings.executionProviderOrder?.[0] ??
      settings.preferredFallbackProvider ??
      settings.providerPriorityOrder[0],
  ),
  getSettings: vi.fn(async () => createSettings()),
}));

vi.mock("~/lib/storage/state", () => ({
  getExtensionState: vi.fn(async () => ({
    lightweightMode: false,
  })),
}));

vi.mock("~/lib/shared/metrics", () => ({
  recordProviderSelection: vi.fn(),
}));

vi.mock("~/lib/translation/provider-status", () => ({
  buildTranslationProviderContext: vi.fn(
    (settings: ReturnType<typeof createSettings>, overrides: Record<string, unknown> = {}) => ({
      transport: overrides.transport,
      baseUrl: overrides.baseUrl,
      model: overrides.model,
      enabled: overrides.enabled,
      autoWarmup: overrides.autoWarmup ?? false,
      eagerLifecycle: overrides.eagerLifecycle ?? true,
      translationTask: overrides.translationTask ?? "page-fallback",
      allowBrowserRuntimeTranslation:
        overrides.allowBrowserRuntimeTranslation ??
        (overrides.currentMode ?? "enhanced") === "enhanced",
      sourceLanguage: overrides.sourceLanguage,
      targetLanguage: overrides.targetLanguage,
      currentMode: overrides.currentMode ?? (settings.startupMode === "lite" ? "lite" : "enhanced"),
      timeoutMs: overrides.timeoutMs,
    }),
  ),
  buildProviderScopedTranslationProviderContext: vi.fn(
    (
      settings: ReturnType<typeof createSettings>,
      providerId: string,
      overrides: Record<string, unknown> = {},
    ) => ({
      transport: overrides.transport ?? settings.providerSettings[providerId]?.transport,
      baseUrl: overrides.baseUrl ?? settings.providerSettings[providerId]?.baseUrl,
      model: overrides.model ?? settings.providerSettings[providerId]?.model,
      enabled: overrides.enabled ?? settings.providerSettings[providerId]?.enabled,
      autoWarmup: overrides.autoWarmup ?? false,
      eagerLifecycle: overrides.eagerLifecycle ?? true,
      translationTask: overrides.translationTask ?? "page-fallback",
      allowBrowserRuntimeTranslation:
        overrides.allowBrowserRuntimeTranslation ??
        (overrides.currentMode ?? "enhanced") === "enhanced",
      sourceLanguage: overrides.sourceLanguage,
      targetLanguage: overrides.targetLanguage,
      currentMode: overrides.currentMode ?? (settings.startupMode === "lite" ? "lite" : "enhanced"),
      timeoutMs: overrides.timeoutMs,
    }),
  ),
  getManagedTranslationProviderStatus: routeTestState.getManagedTranslationProviderStatus,
  getPassiveTranslationProviderStatus: routeTestState.getManagedTranslationProviderStatus,
  getTranslationProviderEnabled: vi.fn(
    (providerId: string, settings: ReturnType<typeof createSettings>) =>
      settings.providerSettings[providerId]?.enabled !== false,
  ),
}));

vi.mock("~/lib/translation/providers/anylang/transport-policy", () => ({
  resolveAnylangTransportPolicy: vi.fn(
    ({
      meta,
      context,
    }: {
      meta: {
        label: string;
        transport: string;
        supportedTransports?: string[];
        capabilities?: Record<string, unknown>;
      };
      context: { baseUrl?: string; allowBrowserRuntimeTranslation?: boolean; transport?: string };
    }) => {
      const transport =
        context.transport && meta.supportedTransports?.includes(context.transport)
          ? context.transport
          : meta.transport === "browser-direct" && context.baseUrl
            ? "http-api"
            : meta.transport;

      if (meta.capabilities?.requiresConfiguredBaseUrl && !context.baseUrl) {
        return {
          allowed: false,
          transport,
          reasonCode: "setup-required",
          reason: `${meta.label} requires configured http-api base URL.`,
        };
      }

      if (transport === "browser-direct" && context.allowBrowserRuntimeTranslation === false) {
        return {
          allowed: false,
          transport,
          reasonCode: "blocked-by-transport",
          reason: `${meta.label} browser-direct transport is not allowed for this request.`,
        };
      }

      return {
        allowed: true,
        transport,
      };
    },
  ),
}));

import {
  buildProviderPriority,
  inspectTranslationProviderRoute,
  resolveNativeFirstRoute,
} from "../router";

describe("translation router", () => {
  beforeEach(() => {
    routeTestState.statuses.clear();
    vi.clearAllMocks();
  });

  it("preserves native-site-switch when Native First is available", () => {
    const decision = resolveNativeFirstRoute(
      {
        pageLang: "en",
        supportedLanguages: [
          { code: "en", label: "English", source: "site", available: true, active: true },
          { code: "zh-CN", label: "Chinese", source: "site", available: true },
        ],
        switchMode: "dom-click",
        confidence: 0.92,
      },
      "zh-CN",
      { nativeFirst: true },
    );

    expect(decision?.providerId).toBe("native-site-switch");
    expect(decision?.reason).toContain("native-site-switch");
  });

  it("reports blocked-by-mode when webllm is evaluated in lite mode", async () => {
    routeTestState.statuses.set(
      "webllm",
      createStatus({
        id: "webllm",
        kind: "browser-runtime",
        label: "WebLLM",
        transport: "browser-direct",
      }),
    );

    const inspection = await inspectTranslationProviderRoute(
      {
        sourceLanguage: "en",
        targetLanguage: "zh-CN",
      },
      {
        settings: createSettings({
          providerPriorityOrder: ["webllm"],
        }),
        currentMode: "lite",
        allowedProviderIds: ["webllm"],
      },
    );

    expect(inspection.decision).toBeUndefined();
    expect(inspection.attempts).toHaveLength(1);
    expect(inspection.attempts[0]?.providerId).toBe("webllm");
    expect(inspection.attempts[0]?.reasonCode).toBe("blocked-by-mode");
  });

  it("reports blocked-by-policy when browser runtime translation is disabled", async () => {
    routeTestState.statuses.set(
      "webllm",
      createStatus({
        id: "webllm",
        kind: "browser-runtime",
        label: "WebLLM",
        transport: "browser-direct",
      }),
    );

    const inspection = await inspectTranslationProviderRoute(
      {
        sourceLanguage: "en",
        targetLanguage: "zh-CN",
      },
      {
        settings: createSettings({
          providerPriorityOrder: ["webllm"],
        }),
        currentMode: "enhanced",
        allowBrowserRuntimeTranslation: false,
        allowedProviderIds: ["webllm"],
      },
    );

    expect(inspection.decision).toBeUndefined();
    expect(inspection.attempts[0]?.reasonCode).toBe("blocked-by-policy");
    expect(inspection.attempts[0]?.transport).toBe("browser-direct");
  });

  it("selects wasm-nmt when ollama is unavailable and webllm is blocked-by-policy", async () => {
    routeTestState.statuses.set(
      "ollama",
      createStatus({
        id: "ollama",
        kind: "local-server",
        label: "Ollama",
        transport: "http-api",
        state: "offline",
        available: false,
        detail: "Local Ollama endpoint is unavailable.",
      }),
    );
    routeTestState.statuses.set(
      "webllm",
      createStatus({
        id: "webllm",
        kind: "browser-runtime",
        label: "WebLLM",
        transport: "browser-direct",
      }),
    );
    routeTestState.statuses.set(
      "wasm-nmt",
      createStatus({
        id: "wasm-nmt",
        kind: "wasm-runtime",
        label: "WASM NMT",
        transport: "local-runtime",
      }),
    );

    const inspection = await inspectTranslationProviderRoute(
      {
        sourceLanguage: "en",
        targetLanguage: "fr",
      },
      {
        settings: createSettings({
          providerPriorityOrder: ["ollama", "webllm", "wasm-nmt"],
        }),
        currentMode: "enhanced",
        allowBrowserRuntimeTranslation: false,
        allowedProviderIds: ["ollama", "webllm", "wasm-nmt"],
      },
    );

    expect(inspection.decision?.providerId).toBe("wasm-nmt");
    expect(inspection.attempts[0]?.providerId).toBe("ollama");
    expect(inspection.attempts[0]?.reasonCode).toBe("not-ready");
    expect(inspection.attempts[1]?.providerId).toBe("webllm");
    expect(inspection.attempts[1]?.reasonCode).toBe("blocked-by-policy");
  });

  it("selects wasm-nmt when ollama is disabled in lite mode", async () => {
    routeTestState.statuses.set(
      "ollama",
      createStatus({
        id: "ollama",
        kind: "local-server",
        label: "Ollama",
        transport: "http-api",
      }),
    );
    routeTestState.statuses.set(
      "webllm",
      createStatus({
        id: "webllm",
        kind: "browser-runtime",
        label: "WebLLM",
        transport: "browser-direct",
      }),
    );
    routeTestState.statuses.set(
      "wasm-nmt",
      createStatus({
        id: "wasm-nmt",
        kind: "wasm-runtime",
        label: "WASM NMT",
        transport: "local-runtime",
      }),
    );

    const inspection = await inspectTranslationProviderRoute(
      {
        sourceLanguage: "en",
        targetLanguage: "de",
      },
      {
        settings: createSettings({
          providerPriorityOrder: ["ollama", "webllm", "wasm-nmt"],
          providerSettings: {
            ollama: { enabled: false, transport: "http-api" },
            webllm: { enabled: true, transport: "browser-direct" },
            "wasm-nmt": { enabled: true, transport: "local-runtime" },
          },
        }),
        currentMode: "lite",
        allowedProviderIds: ["ollama", "webllm", "wasm-nmt"],
      },
    );

    expect(inspection.decision?.providerId).toBe("wasm-nmt");
    expect(inspection.attempts[0]?.providerId).toBe("ollama");
    expect(inspection.attempts[0]?.reasonCode).toBe("disabled");
    expect(inspection.attempts[1]?.providerId).toBe("wasm-nmt");
    expect(inspection.attempts[1]?.reasonCode).toBe("selected");
  });

  it("reports blocked-by-transport for browser-direct remote providers", async () => {
    routeTestState.statuses.set(
      "libretranslate",
      createStatus({
        id: "libretranslate",
        kind: "remote-service",
        label: "LibreTranslate",
        transport: "browser-direct",
      }),
    );

    const inspection = await inspectTranslationProviderRoute(
      {
        sourceLanguage: "en",
        targetLanguage: "fr",
      },
      {
        settings: createSettings({
          providerPriorityOrder: ["libretranslate"],
          providerSettings: {
            libretranslate: {
              enabled: true,
              transport: "browser-direct",
            },
          },
        }),
        currentMode: "enhanced",
        allowBrowserRuntimeTranslation: false,
        allowedProviderIds: ["libretranslate"],
      },
    );

    expect(inspection.decision).toBeUndefined();
    expect(inspection.attempts[0]?.providerId).toBe("libretranslate");
    expect(inspection.attempts[0]?.reasonCode).toBe("blocked-by-transport");
    expect(inspection.attempts[0]?.transport).toBe("browser-direct");
  });

  it("reports setup-required for remote providers that need a configured base url", async () => {
    routeTestState.statuses.set(
      "gateway",
      createStatus({
        id: "gateway",
        kind: "remote-service",
        label: "AI Gateway",
        transport: "http-api",
      }),
    );

    const inspection = await inspectTranslationProviderRoute(
      {
        sourceLanguage: "en",
        targetLanguage: "zh-CN",
      },
      {
        settings: createSettings({
          providerPriorityOrder: ["gateway"],
          providerSettings: {
            gateway: {
              enabled: true,
              transport: "http-api",
            },
          },
        }),
        currentMode: "enhanced",
        allowedProviderIds: ["gateway"],
      },
    );

    expect(inspection.decision).toBeUndefined();
    expect(inspection.attempts[0]?.providerId).toBe("gateway");
    expect(inspection.attempts[0]?.reasonCode).toBe("setup-required");
    expect(inspection.attempts[0]?.transport).toBe("http-api");
  });

  it("reports setup-required for gateway when base url or model is missing", async () => {
    routeTestState.statuses.set(
      "gateway",
      createStatus({
        id: "gateway",
        kind: "remote-service",
        label: "AI Gateway",
        transport: "http-api",
        state: "offline",
        available: false,
        detail: "Configure a gateway base URL and model before enabling remote fallback.",
      }),
    );

    const inspection = await inspectTranslationProviderRoute(
      {
        sourceLanguage: "en",
        targetLanguage: "zh-CN",
      },
      {
        settings: createSettings({
          providerPriorityOrder: ["gateway"],
          providerSettings: {
            gateway: {
              enabled: true,
              transport: "http-api",
              baseUrl: "",
              model: "",
            },
          },
        }),
        currentMode: "enhanced",
        allowedProviderIds: ["gateway"],
      },
    );

    expect(inspection.decision).toBeUndefined();
    expect(inspection.attempts[0]?.providerId).toBe("gateway");
    expect(inspection.attempts[0]?.reasonCode).toBe("setup-required");
    expect(inspection.attempts[0]?.reason).toContain("Configure a gateway base URL and model");
  });

  it("reports setup-required for lmstudio when endpoint or model is missing", async () => {
    routeTestState.statuses.set(
      "lmstudio",
      createStatus({
        id: "lmstudio",
        kind: "local-server",
        label: "LM Studio",
        transport: "http-api",
        state: "offline",
        available: false,
        detail: "Set the LM Studio endpoint and model before using the local server fallback.",
      }),
    );

    const inspection = await inspectTranslationProviderRoute(
      {
        sourceLanguage: "en",
        targetLanguage: "zh-CN",
      },
      {
        settings: createSettings({
          providerPriorityOrder: ["lmstudio"],
          providerSettings: {
            lmstudio: {
              enabled: true,
              transport: "http-api",
              baseUrl: "",
              model: "",
            },
          },
        }),
        currentMode: "enhanced",
        allowedProviderIds: ["lmstudio"],
      },
    );

    expect(inspection.decision).toBeUndefined();
    expect(inspection.attempts[0]?.providerId).toBe("lmstudio");
    expect(inspection.attempts[0]?.reasonCode).toBe("setup-required");
    expect(inspection.attempts[0]?.reason).toContain("LM Studio endpoint and model");
  });

  it("explains when gateway is selected through explicit provider priority", async () => {
    routeTestState.statuses.set(
      "gateway",
      createStatus({
        id: "gateway",
        kind: "remote-service",
        label: "AI Gateway",
        transport: "http-api",
      }),
    );

    const inspection = await inspectTranslationProviderRoute(
      {
        sourceLanguage: "en",
        targetLanguage: "fr",
      },
      {
        settings: createSettings({
          preferredFallbackProvider: "gateway",
          providerPriorityOrder: ["gateway", "ollama", "wasm-nmt", "webllm"],
          providerSettings: {
            gateway: {
              enabled: true,
              transport: "http-api",
              baseUrl: "https://gateway.example.com",
              model: "gpt-4.1-mini",
            },
          },
        }),
        currentMode: "enhanced",
        allowedProviderIds: ["gateway"],
      },
    );

    expect(inspection.decision?.providerId).toBe("gateway");
    expect(inspection.decision?.reason).toContain("AI Gateway");
    expect(inspection.decision?.reason).toContain("ranked highest");
  });

  it("explains when lmstudio is selected from the default local-first fallback order", async () => {
    routeTestState.statuses.set(
      "ollama",
      createStatus({
        id: "ollama",
        kind: "local-server",
        label: "Ollama",
        transport: "http-api",
      }),
    );
    routeTestState.statuses.set(
      "wasm-nmt",
      createStatus({
        id: "wasm-nmt",
        kind: "wasm-runtime",
        label: "WASM NMT",
        transport: "local-runtime",
      }),
    );
    routeTestState.statuses.set(
      "webllm",
      createStatus({
        id: "webllm",
        kind: "browser-runtime",
        label: "WebLLM",
        transport: "browser-direct",
      }),
    );
    routeTestState.statuses.set(
      "lmstudio",
      createStatus({
        id: "lmstudio",
        kind: "local-server",
        label: "LM Studio",
        transport: "http-api",
      }),
    );

    const inspection = await inspectTranslationProviderRoute(
      {
        sourceLanguage: "en",
        targetLanguage: "fr",
      },
      {
        settings: createSettings({
          preferredFallbackProvider: "ollama",
          providerPriorityOrder: ["ollama", "wasm-nmt", "webllm", "lmstudio"],
          providerSettings: {
            ollama: { enabled: false, transport: "http-api" },
            "wasm-nmt": { enabled: false, transport: "local-runtime" },
            webllm: { enabled: false, transport: "browser-direct" },
            lmstudio: {
              enabled: true,
              transport: "http-api",
              baseUrl: "http://localhost:1234/v1",
              model: "qwen2.5-7b-instruct",
            },
          },
        }),
        currentMode: "enhanced",
        allowedProviderIds: ["ollama", "wasm-nmt", "webllm", "lmstudio"],
      },
    );

    expect(inspection.decision?.providerId).toBe("lmstudio");
    expect(inspection.decision?.reason).toContain("LM Studio");
    expect(inspection.decision?.reason).toContain("local-first fallback order");
  });

  it("keeps gateway and lmstudio behind the existing defaults until users reorder them", async () => {
    const priority = await buildProviderPriority(
      createSettings({
        providerPriorityOrder: ["ollama", "wasm-nmt", "webllm"],
        providerSettings: {
          ollama: { enabled: true, transport: "http-api" },
          "wasm-nmt": { enabled: true, transport: "local-runtime" },
          webllm: { enabled: true, transport: "browser-direct" },
          lmstudio: {
            enabled: true,
            transport: "http-api",
            baseUrl: "http://localhost:1234/v1",
            model: "llama-3.1-8b",
          },
          gateway: {
            enabled: true,
            transport: "http-api",
            baseUrl: "https://gateway.example.com",
            model: "gpt-4.1-mini",
          },
        },
      }),
      "enhanced",
    );

    expect(priority.indexOf("ollama")).toBeLessThan(priority.indexOf("lmstudio"));
    expect(priority.indexOf("webllm")).toBeLessThan(priority.indexOf("gateway"));
    expect(priority.at(-2)).toBe("lmstudio");
    expect(priority.at(-1)).toBe("gateway");
  });
});

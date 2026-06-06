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
  supportedLanguagePairs?: Array<{ source: string; target: string }>;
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
    "tartu-nlp": {
      id: "tartu-nlp",
      kind: "remote-service",
      meta: {
        label: "TartuNLP",
        description: "TartuNLP public endpoint.",
        transport: "browser-direct",
        capabilities: {},
      },
      supportsPair: vi.fn((_sourceLanguage?: string, _targetLanguage?: string) => ({
        supported: false,
        reason:
          "TartuNLP cannot translate en -> zh-CN. It supports only en, et, de, lt, lv, fi, ru, no, hu, se and requires a detected source language.",
      })),
    },
    deepl: {
      id: "deepl",
      kind: "remote-service",
      meta: {
        label: "DeepL",
        description: "DeepL remote endpoint.",
        transport: "http-api",
        capabilities: {},
      },
    },
  },
}));

const routeTestState = vi.hoisted(() => {
  const statuses = new Map<string, TestTranslationProviderStatus>();

  return {
    statuses,
    getManagedTranslationProviderStatus: vi.fn(async (providerId: string) => {
      const status = statuses.get(providerId);
      if (!status) {
        throw new Error(`Missing mock status for ${providerId}`);
      }

      return status;
    }),
  };
});

function createSettings(
  overrides: Partial<{
    autoFallback: boolean;
    nativeFirst: boolean;
    selectedProviderId: string;
    providerConfigs: Record<string, Record<string, unknown>>;
  }> = {},
): any {
  const providerConfigs = {
    ollama: { enabled: true, transport: "http-api", baseUrl: "http://127.0.0.1:11434" },
    "wasm-nmt": { enabled: true, transport: "local-runtime" },
    webllm: { enabled: true, transport: "browser-direct" },
    ...overrides.providerConfigs,
  };

  return {
    autoFallback: overrides.autoFallback ?? true,
    nativeFirst: overrides.nativeFirst ?? true,
    startupMode: "enhanced",
    fallbackTranslation: {
      selection: {
        selectedProviderId: overrides.selectedProviderId ?? "ollama",
      },
      providerConfigs,
    },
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
    transport: "http-api",
    state: "ready",
    available: true,
    detail: "Provider is ready.",
    checkedAt: new Date().toISOString(),
    ...overrides,
  };
}

vi.mock("~/lib/domains/language/normalization/locale-matcher", () => ({
  areLocalesEquivalent: vi.fn(
    (left: string, right: string) => left.toLowerCase() === right.toLowerCase(),
  ),
  getLocaleLabel: vi.fn((locale: string) => locale),
  matchLocaleLoose: vi.fn((targetLanguage: string, candidates: string[]) => {
    const normalizedTarget = targetLanguage.toLowerCase();
    return (
      candidates.find((candidate) => candidate.toLowerCase() === normalizedTarget) ??
      candidates.find((candidate) => candidate.toLowerCase().split("-")[0] === normalizedTarget)
    );
  }),
}));

vi.mock("~/app.config", () => ({
  default: {
    defaultSourceLanguage: "auto",
    defaultTargetLanguage: "en",
  },
}));

vi.mock("~/lib/domains/ai/model-ref", () => ({
  createAiModelRef: (providerId: string, modelId: string) => `${providerId}/${modelId}`,
  normalizeAiModelRef: (value: string | undefined) => value,
}));

vi.mock("~/lib/domains/translation/provider-definitions", () => ({
  DEFAULT_LM_STUDIO_BASE_URL: "http://localhost:1234/v1",
  DEFAULT_OLLAMA_BASE_URL: "http://127.0.0.1:11434",
  DEFAULT_WEBLLM_MODEL: "Llama-3.2-1B-Instruct-q4f16_1-MLC",
  inferTranslationProviderDefinition: (provider: {
    id: string;
    kind?: string;
    meta?: { capabilities?: Record<string, unknown> };
  }) => ({
    id: provider.id,
    capabilities: {
      requiresConfiguredBaseUrl: provider.id === "gateway" || provider.id === "lmstudio",
      requiresConfiguredModel: provider.id === "gateway" || provider.id === "lmstudio",
    },
  }),
}));

vi.mock("~/lib/domains/translation/selection", () => ({
  DEFAULT_FALLBACK_TRANSLATION_SETTINGS: {
    selection: {
      selectedProviderId: "wasm-nmt",
      selectedModel: undefined,
    },
    providerConfigs: {
      ollama: {
        enabled: true,
        transport: "http-api",
        baseUrl: "http://127.0.0.1:11434",
        model: "",
        loadPolicy: "on-select",
      },
      webllm: {
        enabled: true,
        transport: "browser-direct",
        model: "Llama-3.2-1B-Instruct-q4f16_1-MLC",
        loadPolicy: "manual",
      },
      "wasm-nmt": {
        enabled: true,
        transport: "local-runtime",
        loadPolicy: "on-select",
      },
    },
  },
  getFallbackProviderConfig: (settings: any, providerId: string) =>
    settings.providerConfigs[providerId] ?? {},
  getFallbackProviderPriority: (settings: any) =>
    settings.providerConfigs[settings.selection.selectedProviderId]?.enabled === false
      ? []
      : [settings.selection.selectedProviderId],
  normalizeFallbackTranslationSettings: (settings: any) => settings,
}));

vi.mock("~/lib/domains/settings/store", () => ({
  DEFAULT_SETTINGS: createSettings(),
  getFallbackTranslationProviderIds: vi.fn((settings: ReturnType<typeof createSettings>) => [
    settings.fallbackTranslation.selection.selectedProviderId,
    "wasm-nmt",
    "webllm",
  ]),
  getSelectedFallbackProviderId: vi.fn(
    (settings: ReturnType<typeof createSettings>) =>
      settings.fallbackTranslation.selection.selectedProviderId,
  ),
  getSettings: vi.fn(async () => createSettings()),
}));

vi.mock("~/lib/platform/storage/state", () => ({
  getExtensionState: vi.fn(async () => ({
    lightweightMode: false,
  })),
  getStoredRecentLogs: vi.fn(async () => []),
  setStoredRecentLogs: vi.fn(async () => undefined),
}));

vi.mock("~/lib/support/shared/metrics", () => ({
  recordProviderSelection: vi.fn(),
}));

vi.mock("~/lib/domains/translation/providers/registry", () => ({
  getTranslationProviderById: vi.fn(
    (providerId: keyof typeof providerState.providers) =>
      providerState.providers[providerId] ?? null,
  ),
  getTranslationProviderSelectionLabel: vi.fn(
    (providerId: keyof typeof providerState.providers) =>
      providerState.providers[providerId]?.meta.label,
  ),
}));

vi.mock("~/lib/domains/translation/provider-status", () => ({
  buildTranslationProviderContext: vi.fn(
    (_settings: ReturnType<typeof createSettings>, overrides: Record<string, unknown> = {}) => ({
      transport: overrides.transport,
      baseUrl: overrides.baseUrl,
      model: overrides.model,
      enabled: overrides.enabled,
      eagerLifecycle: false,
      translationTask: "page-fallback",
      autoFallback: overrides.autoFallback,
      allowBrowserRuntimeTranslation: overrides.allowBrowserRuntimeTranslation ?? true,
      sourceLanguage: overrides.sourceLanguage,
      targetLanguage: overrides.targetLanguage,
      currentMode: overrides.currentMode ?? "enhanced",
    }),
  ),
  buildProviderScopedTranslationProviderContext: vi.fn(
    (
      settings: ReturnType<typeof createSettings>,
      providerId: string,
      overrides: Record<string, unknown> = {},
    ) => ({
      transport:
        overrides.transport ?? settings.fallbackTranslation.providerConfigs[providerId]?.transport,
      baseUrl:
        overrides.baseUrl ?? settings.fallbackTranslation.providerConfigs[providerId]?.baseUrl,
      model: overrides.model ?? settings.fallbackTranslation.providerConfigs[providerId]?.model,
      enabled:
        overrides.enabled ?? settings.fallbackTranslation.providerConfigs[providerId]?.enabled,
      eagerLifecycle: false,
      translationTask: "page-fallback",
      autoFallback: overrides.autoFallback,
      allowBrowserRuntimeTranslation: overrides.allowBrowserRuntimeTranslation ?? true,
      sourceLanguage: overrides.sourceLanguage,
      targetLanguage: overrides.targetLanguage,
      currentMode: overrides.currentMode ?? "enhanced",
    }),
  ),
  getManagedTranslationProviderStatus: routeTestState.getManagedTranslationProviderStatus,
  getPassiveTranslationProviderStatus: routeTestState.getManagedTranslationProviderStatus,
  getTranslationProviderEnabled: vi.fn(
    (providerId: string, settings: ReturnType<typeof createSettings>) =>
      settings.fallbackTranslation.providerConfigs[providerId]?.enabled !== false,
  ),
}));

vi.mock("~/lib/domains/translation/providers/anylang/transport-policy", () => ({
  resolveAnylangTransportPolicy: vi.fn(({ meta }: { meta: { transport: string } }) => ({
    allowed: true,
    transport: meta.transport,
  })),
}));

import {
  clearTranslationRouteInspectionCache,
  getFallbackProviderStatuses,
  inspectTranslationProviderCandidate,
  inspectTranslationProviderRoute,
  resolveNativeFirstRoute,
  resolveTranslationProviderRoute,
} from "../router";

describe("translation router", () => {
  beforeEach(() => {
    routeTestState.statuses.clear();
    clearTranslationRouteInspectionCache();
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
  });

  it("checks only the selected provider", async () => {
    routeTestState.statuses.set(
      "ollama",
      createStatus({
        id: "ollama",
        label: "Ollama",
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
          selectedProviderId: "ollama",
        }),
      },
    );

    expect(routeTestState.getManagedTranslationProviderStatus).toHaveBeenCalledTimes(1);
    expect(routeTestState.getManagedTranslationProviderStatus).toHaveBeenCalledWith(
      "ollama",
      expect.anything(),
      expect.anything(),
    );
    expect(inspection.attempts).toHaveLength(1);
    expect(inspection.attempts[0]?.providerId).toBe("ollama");
    expect(inspection.decision?.providerId).toBe("ollama");
    expect(inspection.decision?.reason).toContain("configured fallback provider");
  });

  it("reuses provider inspection briefly for the same provider and language pair", async () => {
    routeTestState.statuses.set(
      "ollama",
      createStatus({
        id: "ollama",
        label: "Ollama",
        transport: "http-api",
      }),
    );
    const input = { sourceLanguage: "en", targetLanguage: "zh-CN" };

    await inspectTranslationProviderCandidate("ollama", input, {
      settings: createSettings({
        selectedProviderId: "ollama",
      }),
    });
    await inspectTranslationProviderCandidate("ollama", input, {
      settings: createSettings({
        selectedProviderId: "ollama",
      }),
    });

    expect(routeTestState.getManagedTranslationProviderStatus).toHaveBeenCalledTimes(1);
  });

  it("does not reuse provider inspection when model changes", async () => {
    routeTestState.statuses.set(
      "ollama",
      createStatus({
        id: "ollama",
        label: "Ollama",
        transport: "http-api",
      }),
    );
    const input = { sourceLanguage: "en", targetLanguage: "zh-CN" };

    await inspectTranslationProviderCandidate("ollama", input, {
      settings: createSettings({
        selectedProviderId: "ollama",
        providerConfigs: {
          ollama: {
            enabled: true,
            transport: "http-api",
            baseUrl: "http://127.0.0.1:11434",
            model: "model-a",
          },
        },
      }),
    });
    await inspectTranslationProviderCandidate("ollama", input, {
      settings: createSettings({
        selectedProviderId: "ollama",
        providerConfigs: {
          ollama: {
            enabled: true,
            transport: "http-api",
            baseUrl: "http://127.0.0.1:11434",
            model: "model-b",
          },
        },
      }),
    });

    expect(routeTestState.getManagedTranslationProviderStatus).toHaveBeenCalledTimes(2);
  });

  it("routes directly to a single scoped provider when it differs from the selected provider", async () => {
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
        targetLanguage: "fr",
      },
      {
        settings: createSettings({
          selectedProviderId: "ollama",
        }),
        allowedProviderIds: ["webllm"],
      },
    );

    expect(routeTestState.getManagedTranslationProviderStatus).toHaveBeenCalledTimes(1);
    expect(routeTestState.getManagedTranslationProviderStatus).toHaveBeenCalledWith(
      "webllm",
      expect.anything(),
      expect.anything(),
    );
    expect(inspection.attempts).toHaveLength(1);
    expect(inspection.attempts[0]?.providerId).toBe("webllm");
    expect(inspection.decision?.providerId).toBe("webllm");
    expect(inspection.decision?.reason).toContain("scoped directly to this fallback provider");
  });

  it("selects ready WebLLM fallback without blocking it in lite runtime mode", async () => {
    routeTestState.statuses.set(
      "webllm",
      createStatus({
        id: "webllm",
        kind: "browser-runtime",
        label: "WebLLM",
        transport: "browser-direct",
        detail:
          "WebLLM runtime is ready with model Llama-3.2-1B-Instruct-q4f16_1-MLC on apple GPU.",
      }),
    );

    const inspection = await inspectTranslationProviderRoute(
      {
        sourceLanguage: "en",
        targetLanguage: "fr",
      },
      {
        settings: createSettings({
          selectedProviderId: "webllm",
        }),
        currentMode: "lite",
      },
    );

    expect(inspection.attempts).toHaveLength(1);
    expect(inspection.attempts[0]).toEqual(
      expect.objectContaining({
        providerId: "webllm",
        reasonCode: "selected",
      }),
    );
    expect(inspection.decision?.providerId).toBe("webllm");
  });

  it("blocks automatic remote provider routing when remote confirmation is required", async () => {
    routeTestState.statuses.set(
      "deepl",
      createStatus({
        id: "deepl",
        kind: "remote-service",
        label: "DeepL",
        transport: "http-api",
      }),
    );

    await expect(
      resolveTranslationProviderRoute(
        {
          sourceLanguage: "en",
          targetLanguage: "fr",
        },
        {
          settings: createSettings({
            autoFallback: false,
            selectedProviderId: "deepl",
            providerConfigs: {
              deepl: {
                enabled: true,
                transport: "http-api",
              },
            },
          }),
        },
      ),
    ).rejects.toThrow(
      "The selected fallback provider is not ready or compatible with the requested language pair.",
    );

    const inspection = await inspectTranslationProviderRoute(
      {
        sourceLanguage: "en",
        targetLanguage: "fr",
      },
      {
        settings: createSettings({
          autoFallback: false,
          selectedProviderId: "deepl",
          providerConfigs: {
            deepl: {
              enabled: true,
              transport: "http-api",
            },
          },
        }),
      },
    );

    expect(inspection.attempts).toEqual([
      expect.objectContaining({
        providerId: "deepl",
        reasonCode: "blocked-by-policy",
        reason: "DeepL is waiting for confirmation before remote translation starts.",
      }),
    ]);
    expect(inspection.decision).toBeUndefined();
    expect(routeTestState.getManagedTranslationProviderStatus).not.toHaveBeenCalled();
  });

  it("does not reuse a remote provider route after remote confirmation changes", async () => {
    routeTestState.statuses.set(
      "deepl",
      createStatus({
        id: "deepl",
        kind: "remote-service",
        label: "DeepL",
        transport: "http-api",
      }),
    );
    const providerConfig = {
      deepl: {
        enabled: true,
        transport: "http-api",
      },
    };

    const allowedInspection = await inspectTranslationProviderRoute(
      {
        sourceLanguage: "en",
        targetLanguage: "fr",
      },
      {
        settings: createSettings({
          autoFallback: true,
          selectedProviderId: "deepl",
          providerConfigs: providerConfig,
        }),
      },
    );
    const blockedInspection = await inspectTranslationProviderRoute(
      {
        sourceLanguage: "en",
        targetLanguage: "fr",
      },
      {
        settings: createSettings({
          autoFallback: false,
          selectedProviderId: "deepl",
          providerConfigs: providerConfig,
        }),
      },
    );

    expect(allowedInspection.decision?.providerId).toBe("deepl");
    expect(blockedInspection.attempts[0]).toEqual(
      expect.objectContaining({
        providerId: "deepl",
        reasonCode: "blocked-by-policy",
      }),
    );
    expect(blockedInspection.decision).toBeUndefined();
    expect(routeTestState.getManagedTranslationProviderStatus).toHaveBeenCalledTimes(1);
  });

  it("routes to WASM NMT when the selected pair needs an on-demand model download", async () => {
    routeTestState.statuses.set(
      "wasm-nmt",
      createStatus({
        id: "wasm-nmt",
        kind: "wasm-runtime",
        label: "WASM NMT",
        transport: "local-runtime",
        state: "download-required",
        available: false,
        detail: "WASM NMT language pair assets need to be downloaded.",
      }),
    );

    const inspection = await inspectTranslationProviderRoute(
      {
        sourceLanguage: "en",
        targetLanguage: "zh-CN",
      },
      {
        settings: createSettings({
          selectedProviderId: "wasm-nmt",
        }),
      },
    );

    expect(inspection.attempts).toHaveLength(1);
    expect(inspection.attempts[0]).toEqual(
      expect.objectContaining({
        providerId: "wasm-nmt",
        available: false,
        reasonCode: "selected",
        state: "download-required",
      }),
    );
    expect(inspection.decision?.providerId).toBe("wasm-nmt");
  });

  it("derives WASM NMT pair support from the offscreen status result", async () => {
    const supportsPair = vi.fn(() => {
      throw new Error("WASM NMT supportsPair should not run in the content route check.");
    });
    providerState.providers["wasm-nmt"] = {
      ...providerState.providers["wasm-nmt"],
      supportsPair,
    } as (typeof providerState.providers)["wasm-nmt"] & { supportsPair: typeof supportsPair };
    routeTestState.statuses.set(
      "wasm-nmt",
      createStatus({
        id: "wasm-nmt",
        kind: "wasm-runtime",
        label: "WASM NMT",
        transport: "local-runtime",
        state: "download-required",
        available: false,
        detail: "WASM NMT language pair assets need to be downloaded.",
        supportedLanguagePairs: [{ source: "en", target: "zh-CN" }],
      }),
    );

    const inspection = await inspectTranslationProviderRoute(
      {
        sourceLanguage: "en",
        targetLanguage: "zh-CN",
      },
      {
        settings: createSettings({
          selectedProviderId: "wasm-nmt",
        }),
      },
    );

    expect(supportsPair).not.toHaveBeenCalled();
    expect(inspection.attempts[0]).toEqual(
      expect.objectContaining({
        pairSupported: true,
        reasonCode: "selected",
      }),
    );
    expect(inspection.decision?.providerId).toBe("wasm-nmt");
  });

  it("fails immediately when the selected provider is unavailable", async () => {
    routeTestState.statuses.set(
      "ollama",
      createStatus({
        id: "ollama",
        label: "Ollama",
        transport: "http-api",
        state: "offline",
        available: false,
        detail: "Local Ollama endpoint is unavailable.",
      }),
    );

    await expect(
      resolveTranslationProviderRoute(
        {
          sourceLanguage: "en",
          targetLanguage: "fr",
        },
        {
          settings: createSettings({
            selectedProviderId: "ollama",
          }),
        },
      ),
    ).rejects.toThrow(
      "The selected fallback provider is not ready or compatible with the requested language pair.",
    );

    const inspection = await inspectTranslationProviderRoute(
      {
        sourceLanguage: "en",
        targetLanguage: "fr",
      },
      {
        settings: createSettings({
          selectedProviderId: "ollama",
        }),
      },
    );

    expect(inspection.attempts).toHaveLength(1);
    expect(inspection.attempts[0]?.providerId).toBe("ollama");
    expect(inspection.attempts[0]?.reasonCode).toBe("not-ready");
    expect(inspection.decision).toBeUndefined();
  });

  it("includes the selected provider pair support reason when routing cannot use it", async () => {
    routeTestState.statuses.set(
      "tartu-nlp",
      createStatus({
        id: "tartu-nlp",
        kind: "remote-service",
        label: "TartuNLP",
        transport: "browser-direct",
      }),
    );

    await expect(
      resolveTranslationProviderRoute(
        {
          sourceLanguage: "en",
          targetLanguage: "zh-CN",
        },
        {
          settings: createSettings({
            selectedProviderId: "tartu-nlp",
            providerConfigs: {
              "tartu-nlp": {
                enabled: true,
                transport: "browser-direct",
              },
            },
          }),
        },
      ),
    ).rejects.toThrow(
      "TartuNLP cannot translate en -> zh-CN. It supports only en, et, de, lt, lv, fi, ru, no, hu, se and requires a detected source language.",
    );
  });

  it("uses explicit context source language for providers that cannot route from auto", async () => {
    const tartuNlp = providerState.providers["tartu-nlp"];
    tartuNlp.supportsPair.mockImplementationOnce((sourceLanguage: string | undefined) => ({
      supported: sourceLanguage === "en",
      reason: `TartuNLP checked ${sourceLanguage ?? "auto"} -> et.`,
    }));
    routeTestState.statuses.set(
      "tartu-nlp",
      createStatus({
        id: "tartu-nlp",
        kind: "remote-service",
        label: "TartuNLP",
        transport: "browser-direct",
      }),
    );

    const route = await resolveTranslationProviderRoute(
      {
        sourceLanguage: "auto",
        targetLanguage: "et",
      },
      {
        sourceLanguage: "en",
        settings: createSettings({
          selectedProviderId: "tartu-nlp",
          providerConfigs: {
            "tartu-nlp": {
              enabled: true,
              transport: "browser-direct",
            },
          },
        }),
      },
    );

    expect(tartuNlp.supportsPair).toHaveBeenCalledWith(
      "en",
      "et",
      expect.objectContaining({
        sourceLanguage: "en",
        targetLanguage: "et",
      }),
    );
    expect(route.providerId).toBe("tartu-nlp");
    expect(route.providerContext).toEqual(
      expect.objectContaining({
        sourceLanguage: "en",
        targetLanguage: "et",
      }),
    );
  });

  it("keeps fallback provider status checks independent when one provider fails", async () => {
    routeTestState.statuses.set(
      "ollama",
      createStatus({
        id: "ollama",
        label: "Ollama",
        transport: "http-api",
      }),
    );
    routeTestState.statuses.set(
      "webllm",
      createStatus({
        id: "webllm",
        label: "WebLLM",
        transport: "browser-direct",
      }),
    );

    const statuses = await getFallbackProviderStatuses({
      sourceLanguage: "en",
      targetLanguage: "fr",
      settings: createSettings(),
    });

    expect(statuses).toEqual([
      {
        providerId: "ollama",
        available: true,
      },
    ]);
  });
});

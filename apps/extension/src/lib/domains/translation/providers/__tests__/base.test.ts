import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => {
  const providers = [
    {
      id: "ollama",
      kind: "local-server",
      meta: {
        id: "ollama",
        label: "Ollama",
        description: "Local provider.",
        transport: "http-api",
      },
      executionCapabilities: ["translate-text", "generate-text", "structured-detect"],
    },
    {
      id: "wasm-nmt",
      kind: "wasm-runtime",
      meta: {
        id: "wasm-nmt",
        label: "WASM NMT",
        description: "Offline provider.",
        transport: "local-runtime",
      },
      executionCapabilities: ["translate-text", "translate-batch"],
    },
    {
      id: "webllm",
      kind: "browser-runtime",
      meta: {
        id: "webllm",
        label: "WebLLM",
        description: "Browser runtime provider.",
        transport: "browser-direct",
      },
      executionCapabilities: ["translate-text", "generate-text", "structured-detect"],
    },
    {
      id: "microsoft-translator",
      kind: "remote-service",
      meta: {
        id: "microsoft-translator",
        label: "Microsoft Translator",
        description: "Remote provider.",
        transport: "http-api",
        capabilities: {
          providerFamily: "anylang",
        },
      },
      executionCapabilities: ["translate-text", "translate-batch"],
    },
    {
      id: "deepl",
      kind: "remote-service",
      meta: {
        id: "deepl",
        label: "DeepL",
        description: "Remote provider.",
        transport: "http-api",
        capabilities: {
          providerFamily: "anylang",
        },
      },
      executionCapabilities: ["translate-text", "translate-batch"],
    },
    {
      id: "libretranslate",
      kind: "remote-service",
      meta: {
        id: "libretranslate",
        label: "LibreTranslate",
        description: "Remote provider.",
        transport: "http-api",
        capabilities: {
          providerFamily: "anylang",
        },
      },
      executionCapabilities: ["translate-text", "translate-batch"],
    },
    {
      id: "lmstudio",
      kind: "local-server",
      meta: {
        id: "lmstudio",
        label: "LM Studio",
        description: "Local OpenAI-compatible provider.",
        transport: "http-api",
        setupRequirements: [
          {
            id: "lmstudio-endpoint",
            label: "LM Studio endpoint",
          },
          {
            id: "lmstudio-model",
            label: "LM Studio model",
          },
        ],
      },
      executionCapabilities: ["translate-text", "generate-text", "structured-detect"],
    },
    {
      id: "gateway",
      kind: "remote-service",
      meta: {
        id: "gateway",
        label: "Hosted LLM routing",
        description: "Hosted model routing provider.",
        transport: "http-api",
        capabilities: {
          providerFamily: "anylang",
        },
        setupRequirements: [
          {
            id: "gateway-base-url",
            label: "Hosted model endpoint",
          },
          {
            id: "gateway-model",
            label: "Gateway model",
          },
        ],
      },
      executionCapabilities: ["translate-text", "generate-text", "structured-detect"],
    },
  ];

  return {
    providers,
    dispatchExecutionTranslate: vi.fn(),
    dispatchExecutionTranslateBatch: vi.fn(),
    toExecutionProviderStatusFromAiState: vi.fn(
      (state: { status: string; available: boolean }) => ({
        id: "gateway",
        kind: "remote-service",
        label: "Hosted LLM routing",
        description: "Hosted model routing provider.",
        transport: "http-api",
        state: state.status,
        available: state.available,
        detail: "ready",
        checkedAt: new Date().toISOString(),
      }),
    ),
  };
});

vi.mock("~/lib/support/execution-providers/ai-status", () => ({
  toExecutionProviderStatusFromAiState: mocks.toExecutionProviderStatusFromAiState,
}));

vi.mock("~/lib/support/execution-providers/dispatcher", () => ({
  dispatchExecutionTranslate: mocks.dispatchExecutionTranslate,
  dispatchExecutionTranslateBatch: mocks.dispatchExecutionTranslateBatch,
}));

vi.mock("~/lib/support/execution-providers/registry", () => ({
  getExecutionProviderById: vi.fn(
    (providerId: string) => mocks.providers.find((provider) => provider.id === providerId) ?? null,
  ),
  getRegisteredExecutionProviders: vi.fn(() => mocks.providers),
  hasExecutionCapability: vi.fn(
    (provider: { executionCapabilities: string[] }, capability: string) =>
      provider.executionCapabilities.includes(capability),
  ),
  normalizeExecutionProviderId: vi.fn((value: string | undefined | null) =>
    value && mocks.providers.some((provider) => provider.id === value) ? value : null,
  ),
}));

vi.mock("~/lib/domains/translation/providers/anylang/base", () => ({
  isAnylangProviderMeta: (meta: { capabilities?: { providerFamily?: string } }) =>
    meta.capabilities?.providerFamily === "anylang",
  resolveAnylangTransport: (meta: { transport: string }) => meta.transport,
}));

vi.mock("~/lib/domains/translation/provider-definitions", () => ({
  inferTranslationProviderDefinition: (provider: { id: string }) => ({
    id: provider.id,
    configSchema: [
      ...(provider.id === "gateway" || provider.id === "lmstudio" ? [{ key: "baseUrl" }] : []),
      ...(provider.id === "wasm-nmt" ? [{ key: "registryUrl" }] : []),
    ],
  }),
  providerSupportsConfigField: (
    definition: { configSchema?: Array<{ key: string }> } | undefined,
    key: string,
  ) => Boolean(definition?.configSchema?.some((field) => field.key === key)),
}));

import {
  getTranslationProviderById,
  getTranslationProviderVariant,
  isManagedAiTranslationProviderId,
  listRegisteredTranslationProviderIds,
} from "../base";

describe("translation provider registry", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("derives translation providers from the unified execution provider catalog", () => {
    const providerIds = listRegisteredTranslationProviderIds();

    expect(providerIds).toEqual([
      "ollama",
      "wasm-nmt",
      "webllm",
      "microsoft-translator",
      "deepl",
      "libretranslate",
      "lmstudio",
      "gateway",
    ]);
    expect(providerIds).not.toContain("chatgpt");
  });

  it("surfaces gateway and lmstudio setup metadata through the translation-facing projection", () => {
    const gateway = getTranslationProviderById("gateway");
    const lmstudio = getTranslationProviderById("lmstudio");

    expect(gateway?.kind).toBe("remote-service");
    expect(gateway?.meta.setupRequirements).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          label: expect.stringMatching(/endpoint/i),
        }),
        expect.objectContaining({
          label: expect.stringMatching(/model/i),
        }),
      ]),
    );

    expect(lmstudio?.kind).toBe("local-server");
    expect(lmstudio?.meta.setupRequirements).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          label: expect.stringMatching(/endpoint/i),
        }),
        expect.objectContaining({
          label: expect.stringMatching(/model/i),
        }),
      ]),
    );
  });

  it("treats only execution providers with AI capabilities as managed AI translation providers", () => {
    expect(isManagedAiTranslationProviderId("gateway")).toBe(true);
    expect(isManagedAiTranslationProviderId("lmstudio")).toBe(true);
    expect(isManagedAiTranslationProviderId("ollama")).toBe(true);
    expect(isManagedAiTranslationProviderId("wasm-nmt")).toBe(false);
    expect(isManagedAiTranslationProviderId("microsoft-translator")).toBe(false);
    expect(isManagedAiTranslationProviderId("deepl")).toBe(false);
    expect(isManagedAiTranslationProviderId("libretranslate")).toBe(false);
  });

  it("builds provider variants from a single execution-provider fact source", () => {
    expect(
      getTranslationProviderVariant("gateway", {
        transport: "http-api",
        baseUrl: "https://gateway.example.com/v1/",
        model: "openai/gpt-4.1-mini",
      }),
    ).toBe("http-api|base=https://gateway.example.com/v1|model=openai/gpt-4.1-mini");

    expect(
      getTranslationProviderVariant("lmstudio", {
        transport: "http-api",
        baseUrl: "http://localhost:1234/v1/",
        model: "qwen2.5-7b-instruct",
      }),
    ).toBe("http-api|base=http://localhost:1234/v1|model=qwen2.5-7b-instruct");

    expect(
      getTranslationProviderVariant("webllm", {
        transport: "browser-direct",
        model: "gemini-nano",
        prompt: "Translate in a terse style.",
      }),
    ).toMatch(/^browser-direct\|model=gemini-nano\|prompt=[0-9a-f]{8}$/);

    expect(
      getTranslationProviderVariant("wasm-nmt", {
        transport: "local-runtime",
        registryUrl: "https://cdn.example.com/registry.json/",
      }),
    ).toBe("local-runtime|registry=https://cdn.example.com/registry.json");
  });
});

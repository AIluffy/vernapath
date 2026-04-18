import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => ({
  storageLocalGet: vi.fn(),
  storageLocalSet: vi.fn(),
}));

vi.mock("~/lib/storage/local", () => ({
  storageLocalGet: mocks.storageLocalGet,
  storageLocalSet: mocks.storageLocalSet,
}));

vi.mock("~/app.config", () => ({
  default: {
    defaultSourceLanguage: "auto",
    defaultTargetLanguage: "en",
  },
}));

vi.mock("~/lib/debug/actions", () => ({
  normalizeDebugActionIds: (actionIds: string[] | undefined) => actionIds ?? [],
}));

vi.mock("~/lib/runtime/feature-flags", () => ({
  filterRuntimeProviderIds: (providerIds: string[]) => providerIds,
}));

vi.mock("~/lib/storage/keys", () => ({
  STORAGE_KEYS: {
    settings: "settings",
  },
}));

vi.mock("~/lib/translation/providers/base", () => ({
  getRegisteredTranslationProviders: () => [
    {
      id: "ollama",
      meta: {
        transport: "http-api",
        capabilities: {
          defaultEnabled: true,
        },
      },
    },
    {
      id: "wasm-nmt",
      meta: {
        transport: "local-runtime",
        capabilities: {
          defaultEnabled: true,
        },
      },
    },
    {
      id: "webllm",
      meta: {
        transport: "browser-direct",
        capabilities: {
          defaultEnabled: true,
        },
      },
    },
    {
      id: "lmstudio",
      meta: {
        transport: "http-api",
        capabilities: {
          defaultEnabled: false,
        },
      },
    },
    {
      id: "gateway",
      meta: {
        transport: "http-api",
        capabilities: {
          defaultEnabled: false,
        },
      },
    },
  ],
  listRegisteredTranslationProviderIds: () => [
    "ollama",
    "wasm-nmt",
    "webllm",
    "lmstudio",
    "gateway",
  ],
  normalizeRegisteredTranslationProviderId: (providerId: string | undefined) => providerId,
}));

import { getSettings } from "../settings";

describe("settings provider defaults", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.storageLocalGet.mockResolvedValue({});
  });

  it("normalizes gateway and lmstudio provider settings as disabled defaults", async () => {
    const settings = await getSettings();

    expect(settings.providerSettings.gateway).toEqual({
      enabled: false,
      transport: "http-api",
      baseUrl: "",
      model: "",
    });
    expect(settings.providerSettings.lmstudio).toEqual({
      enabled: false,
      transport: "http-api",
      baseUrl: "http://localhost:1234/v1",
      model: "",
    });
  });
});

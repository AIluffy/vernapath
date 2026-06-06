import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

import { DEFAULT_AI_SETTINGS } from "~/lib/domains/ai/settings-store";
import { DEFAULT_SETTINGS } from "~/lib/domains/settings/store";
import { DEFAULT_TRANSLATION_SETTINGS } from "~/lib/domains/translation/settings-store";
import type {
  TranslationProviderId,
  TranslationProviderStatus,
} from "~/lib/domains/translation/providers/registry";
import type { AppSettingsSnapshot } from "~/lib/support/app-settings-snapshot";

const mocks = vi.hoisted(() => ({
  getManagedTranslationProviderStatus: vi.fn(),
}));

vi.mock("~/lib/domains/translation/provider-status", async (importOriginal) => {
  const actual = await importOriginal<typeof import("~/lib/domains/translation/provider-status")>();

  return {
    ...actual,
    getManagedTranslationProviderStatus: mocks.getManagedTranslationProviderStatus,
  };
});

import { buildProviderSummaries } from "../provider-summary";

function createSettingsSnapshot(): AppSettingsSnapshot {
  return {
    ...DEFAULT_SETTINGS,
    ...DEFAULT_TRANSLATION_SETTINGS,
    ai: DEFAULT_AI_SETTINGS,
  };
}

function createReadyStatus(providerId: TranslationProviderId): TranslationProviderStatus {
  return {
    id: providerId,
    kind: "local-server",
    label: providerId,
    description: `${providerId} test provider`,
    transport: "local-runtime",
    state: "ready",
    available: true,
    detail: `${providerId} is ready.`,
    checkedAt: "2026-05-27T00:00:00.000Z",
  };
}

describe("buildProviderSummaries", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    mocks.getManagedTranslationProviderStatus.mockImplementation(
      async (providerId: TranslationProviderId) => {
        if (providerId === "wasm-nmt") {
          throw new Error("Failed to fetch");
        }

        return createReadyStatus(providerId);
      },
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("keeps settings summary available when one provider status request fails", async () => {
    const summaries = await buildProviderSummaries(
      null,
      createSettingsSnapshot(),
      "enhanced",
      {
        family: "chromium",
        supportsOffscreen: true,
        supportsSidePanel: true,
        supportsBuiltInAi: false,
        supportsWebGpu: true,
        browserNote: "Chromium test target.",
        webllmConstraintNote: "WebGPU is available.",
      },
      {
        hasStorage: true,
        hasActiveTab: true,
        hasTabs: true,
        hasScripting: true,
        hasHostAccess: true,
        missingPermissions: [],
        missingOrigins: [],
        injectable: true,
      },
      null,
    );

    const wasmSummary = summaries.find((summary) => summary.id === "wasm-nmt");

    expect(wasmSummary).toMatchObject({
      id: "wasm-nmt",
      state: "unavailable",
      supported: true,
    });
    expect(wasmSummary?.detail).toContain("Failed to fetch");
  });

  it("builds WebLLM summary from stored runtime state without live probing the provider", async () => {
    const settings = createSettingsSnapshot();
    const webllmConfig = settings.fallbackTranslation.providerConfigs.webllm;

    const summaries = await buildProviderSummaries(
      null,
      {
        ...settings,
        fallbackTranslation: {
          ...settings.fallbackTranslation,
          selection: {
            selectedProviderId: "webllm",
          },
          providerConfigs: {
            ...settings.fallbackTranslation.providerConfigs,
            webllm: {
              ...webllmConfig,
              enabled: true,
            },
          },
        },
      },
      "enhanced",
      {
        family: "chromium",
        supportsOffscreen: true,
        supportsSidePanel: true,
        supportsBuiltInAi: false,
        supportsWebGpu: true,
        browserNote: "Chromium test target.",
        webllmConstraintNote: "WebGPU is available.",
      },
      {
        hasStorage: true,
        hasActiveTab: true,
        hasTabs: true,
        hasScripting: true,
        hasHostAccess: true,
        missingPermissions: [],
        missingOrigins: [],
        injectable: true,
      },
      {
        state: "download-required",
        model: "Qwen2.5-1.5B-Instruct-q4f16_1-MLC",
        supported: true,
        host: "none",
        transport: "none",
        updatedAt: "2026-05-29T00:00:00.000Z",
      },
    );

    const webllmSummary = summaries.find((summary) => summary.id === "webllm");

    expect(mocks.getManagedTranslationProviderStatus).not.toHaveBeenCalledWith(
      "webllm",
      expect.anything(),
      expect.anything(),
    );
    expect(webllmSummary).toMatchObject({
      id: "webllm",
      state: "download-required",
      supported: true,
      transport: "browser-direct",
    });
    expect(webllmSummary?.detail).toContain("needs to load it");
  });
});

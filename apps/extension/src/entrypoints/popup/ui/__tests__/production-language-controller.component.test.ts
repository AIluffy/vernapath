import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import type { ResolvedLanguageEntry, SiteLanguageCapability } from "~/lib/domains/language/types";
import type { LanguageStatusMessage } from "~/lib/platform/messaging/protocol";
import type { AppSettingsSnapshot } from "~/lib/support/app-settings-snapshot";

interface ControllerTestInput {
  capability: SiteLanguageCapability;
  entries: ResolvedLanguageEntry[];
  defaultTargetLanguage?: string;
}

const mocks = vi.hoisted(() => ({
  getAppSettingsSnapshot: vi.fn(),
  getStoredWasmNmtRuntimeState: vi.fn(),
  initializeProviderRuntime: vi.fn(),
  requestLanguageSwitch: vi.fn(),
  requestOpenDashboard: vi.fn(),
  setDefaultTargetLanguage: vi.fn(),
  subscribeActiveTabLanguageStatus: vi.fn<
    (listener: (payload: LanguageStatusMessage["payload"]) => void) => () => void
  >(() => vi.fn()),
  watchSettings: vi.fn(() => vi.fn()),
}));

vi.mock("~/lib/support/app-settings-snapshot", () => ({
  getAppSettingsSnapshot: mocks.getAppSettingsSnapshot,
}));

vi.mock("~/lib/platform/storage/state", () => ({
  getStoredWasmNmtRuntimeState: mocks.getStoredWasmNmtRuntimeState,
}));

vi.mock("~/lib/platform/storage/items", () => ({
  STORAGE_ITEMS: {
    settings: {
      watch: mocks.watchSettings,
    },
  },
}));

vi.mock("~/lib/platform/messaging/rpc", () => ({
  requestLanguageSwitch: mocks.requestLanguageSwitch,
  requestOpenDashboard: mocks.requestOpenDashboard,
}));

vi.mock("~/lib/platform/messaging/provider-runtime-client", () => ({
  initializeProviderRuntime: mocks.initializeProviderRuntime,
}));

vi.mock("../../lib/language-status", () => ({
  subscribeActiveTabLanguageStatus: mocks.subscribeActiveTabLanguageStatus,
}));

vi.mock("~/lib/domains/settings/user-settings-store", () => ({
  setDefaultTargetLanguage: mocks.setDefaultTargetLanguage,
}));

function createSettingsSnapshot(): AppSettingsSnapshot {
  return {
    defaultTargetLanguage: "zh-CN",
    translationProvider: {
      selection: {
        activeProviderId: "wasm-nmt",
      },
      providerConfigs: {
        "wasm-nmt": {
          enabled: true,
          transport: "local-runtime",
          loadPolicy: "on-select",
          registryUrl: "https://example.com/index.json",
        },
      },
    },
    nativeFirst: true,
  } as unknown as AppSettingsSnapshot;
}

function createCapability(
  supportedLanguages: SiteLanguageCapability["supportedLanguages"] = [],
): SiteLanguageCapability {
  return {
    pageLang: "en",
    supportedLanguages,
    confidence: 0.42,
    switchMode: supportedLanguages.length > 0 ? "dom-click" : "unknown",
  };
}

function createEntries(): ResolvedLanguageEntry[] {
  return [
    {
      code: "de",
      label: "Deutsch",
      mode: "native",
      active: false,
      available: true,
    },
    {
      code: "en",
      label: "English",
      mode: "native",
      active: true,
      available: true,
    },
  ];
}

describe("production language controller", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    mocks.getAppSettingsSnapshot.mockResolvedValue(createSettingsSnapshot());
    mocks.setDefaultTargetLanguage.mockResolvedValue(createSettingsSnapshot());
    mocks.requestLanguageSwitch.mockResolvedValue({
      status: "fallback",
      targetLanguage: "de",
      capability: createCapability(),
      entries: createEntries(),
    });
    mocks.getStoredWasmNmtRuntimeState.mockResolvedValue({
      state: "download-required",
      supportedLanguagePairs: [{ source: "en", target: "zh-CN" }],
      cachedLanguagePairs: [],
      loadedLanguagePairs: [],
      registryUrl: "https://example.com/index.json",
      updatedAt: "2026-06-02T00:00:00.000Z",
    });
    mocks.initializeProviderRuntime.mockResolvedValue({
      task: "execution.provider-task",
      providerId: "wasm-nmt",
      status: {
        id: "wasm-nmt",
        state: "downloading",
        available: false,
      },
    });
    vi.stubGlobal("browser", {
      runtime: {},
    });
    vi.stubGlobal("$state", <T>(value: T) => value);
    vi.stubGlobal(
      "$derived",
      Object.assign(<T>(value: T) => value, {
        by: <T>(fn: () => T) => fn(),
      }),
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("does not auto-load a WASM NMT pair when the default target matches the page source", async () => {
    const { createProductionLanguageController } =
      await import("../production-language-controller.svelte");
    const controller = createProductionLanguageController(() => ({
      capability: createCapability(),
      defaultTargetLanguage: "en",
      entries: [],
    }));

    const cleanup = controller.mount();
    await vi.waitFor(() => {
      expect(mocks.getAppSettingsSnapshot).toHaveBeenCalled();
    });
    expect(controller.selectedTargetLanguage).toBe("en");
    expect(mocks.initializeProviderRuntime).not.toHaveBeenCalled();

    cleanup();
  });

  it("auto-loads the default WASM NMT language pair after settings sync", async () => {
    const { createProductionLanguageController } =
      await import("../production-language-controller.svelte");
    const controller = createProductionLanguageController(() => ({
      capability: createCapability(),
      defaultTargetLanguage: "zh-CN",
      entries: [],
    }));

    const cleanup = controller.mount();

    await vi.waitFor(() => {
      expect(mocks.initializeProviderRuntime).toHaveBeenCalledWith("wasm-nmt", {
        sourceLanguage: "en",
        targetLanguage: "zh-CN",
      });
    });

    cleanup();
  });

  it("syncs resolved page input after the popup starts from empty state", async () => {
    let input: ControllerTestInput = {
      capability: {
        supportedLanguages: [],
        confidence: 0,
        switchMode: "unknown",
      } satisfies SiteLanguageCapability,
      defaultTargetLanguage: "",
      entries: [] as ResolvedLanguageEntry[],
    };
    const { createProductionLanguageController } =
      await import("../production-language-controller.svelte");
    const controller = createProductionLanguageController(() => input);

    expect(controller.selectedTargetLanguage).toBe("");
    expect(controller.model.state).toBe("checking");

    input = {
      capability: createCapability(),
      defaultTargetLanguage: "zh-CN",
      entries: createEntries(),
    };
    controller.syncInput();

    expect(controller.selectedTargetLanguage).toBe("en");
    expect(controller.languageOptions.find((option) => option.code === "en")).toEqual(
      expect.objectContaining({
        current: true,
        selected: true,
      }),
    );
  });

  it("auto-loads the selected WASM NMT language pair from page source to page target", async () => {
    const { createProductionLanguageController } =
      await import("../production-language-controller.svelte");
    const controller = createProductionLanguageController(() => ({
      capability: createCapability(),
      defaultTargetLanguage: "zh-CN",
      entries: createEntries(),
    }));

    const cleanup = controller.mount();
    await vi.waitFor(() => {
      expect(mocks.getAppSettingsSnapshot).toHaveBeenCalled();
    });

    await controller.handleLanguageSelect("zh-CN");

    await vi.waitFor(() => {
      expect(mocks.initializeProviderRuntime).toHaveBeenCalledWith("wasm-nmt", {
        sourceLanguage: "en",
        targetLanguage: "zh-CN",
      });
    });
    expect(mocks.requestLanguageSwitch).toHaveBeenCalledWith("zh-CN");

    cleanup();
  });

  it("asks the WASM NMT runtime to refresh support before treating an uncached registry pair as unsupported", async () => {
    mocks.getStoredWasmNmtRuntimeState.mockResolvedValueOnce({
      state: "download-required",
      supportedLanguagePairs: [{ source: "en", target: "zh-CN" }],
      cachedLanguagePairs: [],
      loadedLanguagePairs: [],
      registryUrl: "https://example.com/index.json",
      updatedAt: "2026-06-02T00:00:00.000Z",
    });
    const { createProductionLanguageController } =
      await import("../production-language-controller.svelte");
    const controller = createProductionLanguageController(() => ({
      capability: createCapability(),
      defaultTargetLanguage: "zh-CN",
      entries: createEntries(),
    }));

    await controller.handleLanguageSelect("ja");

    expect(mocks.initializeProviderRuntime).toHaveBeenCalledWith("wasm-nmt", {
      sourceLanguage: "en",
      targetLanguage: "ja",
    });
  });

  it("keeps the selected target loading until a missing WASM NMT language pair is ready before translating", async () => {
    let resolveModelLoad: (() => void) | undefined;
    mocks.initializeProviderRuntime.mockReturnValueOnce(
      new Promise((resolve) => {
        resolveModelLoad = () => {
          resolve({
            task: "execution.provider-task",
            providerId: "wasm-nmt",
            status: {
              id: "wasm-nmt",
              state: "ready",
              available: true,
            },
          });
        };
      }),
    );
    mocks.requestLanguageSwitch.mockResolvedValueOnce({
      status: "fallback",
      targetLanguage: "zh-CN",
      capability: createCapability(),
      entries: createEntries(),
    });
    const { createProductionLanguageController } =
      await import("../production-language-controller.svelte");
    const controller = createProductionLanguageController(() => ({
      capability: createCapability(),
      defaultTargetLanguage: "zh-CN",
      entries: createEntries(),
    }));

    const selection = controller.handleLanguageSelect("zh-CN");

    await vi.waitFor(() => {
      expect(mocks.initializeProviderRuntime).toHaveBeenCalledWith("wasm-nmt", {
        sourceLanguage: "en",
        targetLanguage: "zh-CN",
      });
    });
    expect(mocks.requestLanguageSwitch).not.toHaveBeenCalled();
    expect(controller.languageOptions.find((option) => option.code === "zh-CN")).toEqual(
      expect.objectContaining({
        busy: true,
        current: false,
        progressPercent: undefined,
        selected: false,
        statusLabel: "Loading",
      }),
    );

    resolveModelLoad?.();
    await selection;

    expect(mocks.requestLanguageSwitch).toHaveBeenCalledWith("zh-CN");
    expect(controller.languageOptions.find((option) => option.code === "zh-CN")).toEqual(
      expect.objectContaining({
        busy: false,
        current: true,
        selected: true,
      }),
    );
  });

  it("shows loading on the default target language row while its WASM NMT package is loading", async () => {
    let resolveModelLoad: (() => void) | undefined;
    mocks.initializeProviderRuntime.mockReturnValueOnce(
      new Promise((resolve) => {
        resolveModelLoad = () => {
          resolve({
            task: "execution.provider-task",
            providerId: "wasm-nmt",
            status: {
              id: "wasm-nmt",
              state: "ready",
              available: true,
            },
          });
        };
      }),
    );
    mocks.requestLanguageSwitch.mockResolvedValueOnce({
      status: "fallback",
      targetLanguage: "zh-CN",
      capability: createCapability(),
      entries: createEntries(),
    });
    const { createProductionLanguageController } =
      await import("../production-language-controller.svelte");
    const controller = createProductionLanguageController(() => ({
      capability: createCapability(),
      defaultTargetLanguage: "zh-CN",
      entries: createEntries(),
    }));

    const selection = controller.handleLanguageSelect("zh-CN");

    await vi.waitFor(() => {
      expect(mocks.initializeProviderRuntime).toHaveBeenCalled();
    });
    expect(controller.languageOptions.find((option) => option.code === "zh-CN")).toEqual(
      expect.objectContaining({
        busy: true,
        progressPercent: undefined,
        statusLabel: "Loading",
      }),
    );
    expect(mocks.requestLanguageSwitch).not.toHaveBeenCalled();

    resolveModelLoad?.();
    await selection;

    expect(mocks.requestLanguageSwitch).toHaveBeenCalledWith("zh-CN");
  });

  it("sorts the page source first, default target second, then other languages by popularity", async () => {
    const { createProductionLanguageController } =
      await import("../production-language-controller.svelte");
    const controller = createProductionLanguageController(() => ({
      capability: createCapability([
        {
          code: "de",
          label: "Deutsch",
          source: "site",
          available: true,
        },
        {
          code: "pt-BR",
          label: "Português do Brasil",
          source: "site",
          available: true,
        },
      ]),
      defaultTargetLanguage: "zh-CN",
      entries: [
        {
          code: "de",
          label: "Deutsch",
          mode: "native",
          active: false,
          available: true,
        },
        {
          code: "pt-BR",
          label: "Português do Brasil",
          mode: "native",
          active: false,
          available: true,
        },
      ],
    }));

    expect(controller.languageOptions.slice(0, 6)).toEqual([
      expect.objectContaining({ code: "en", label: "English", mode: "translation" }),
      expect.objectContaining({ code: "zh-CN", label: "简体中文", mode: "translation" }),
      expect.objectContaining({ code: "de", label: "Deutsch", mode: "native" }),
      expect.objectContaining({ code: "es", label: "Español", mode: "translation" }),
      expect.objectContaining({ code: "ja", label: "日本語", mode: "translation" }),
      expect.objectContaining({ code: "fr", label: "Français", mode: "translation" }),
    ]);
    expect(controller.languageOptions.filter((option) => option.code === "de")).toHaveLength(1);
    expect(controller.languageOptions).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ code: "it", label: "Italiano" }),
        expect.objectContaining({ code: "id", label: "Bahasa Indonesia" }),
        expect.objectContaining({ code: "pt", label: "Português" }),
        expect.objectContaining({ code: "ru", label: "Русский" }),
        expect.objectContaining({ code: "uk", label: "Українська" }),
      ]),
    );
    expect(controller.languageOptions.filter((option) => option.code === "pt-BR")).toHaveLength(1);
    expect(controller.languageOptions.filter((option) => option.code === "pt")).toHaveLength(1);
    expect(controller.languageOptions.map((option) => option.code)).toContain("uk");
  });

  it("inserts an uncommon default target language directly after the page source", async () => {
    const { createProductionLanguageController } =
      await import("../production-language-controller.svelte");
    const controller = createProductionLanguageController(() => ({
      capability: createCapability([
        {
          code: "de",
          label: "Deutsch",
          source: "site",
          available: true,
        },
        {
          code: "pt-BR",
          label: "Português do Brasil",
          source: "site",
          available: true,
        },
      ]),
      defaultTargetLanguage: "nl",
      entries: [
        {
          code: "de",
          label: "Deutsch",
          mode: "native",
          active: false,
          available: true,
        },
        {
          code: "pt-BR",
          label: "Português do Brasil",
          mode: "native",
          active: false,
          available: true,
        },
      ],
    }));

    expect(controller.languageOptions.slice(0, 5)).toEqual([
      expect.objectContaining({ code: "en", label: "English", mode: "translation" }),
      expect.objectContaining({ code: "nl", label: "Nederlands", mode: "translation" }),
      expect.objectContaining({
        code: "de",
        label: "Deutsch",
        mode: "native",
      }),
      expect.objectContaining({ code: "es", label: "Español", mode: "translation" }),
      expect.objectContaining({ code: "ja", label: "日本語", mode: "translation" }),
    ]);
  });

  it("dedupes aliased native language entries without merging regional options", async () => {
    const { createProductionLanguageController } =
      await import("../production-language-controller.svelte");
    const controller = createProductionLanguageController(() => ({
      capability: createCapability(),
      defaultTargetLanguage: "zh-CN",
      entries: [
        {
          code: "de-DE",
          label: "German",
          mode: "native",
          active: false,
          available: true,
        },
        {
          code: "de",
          label: "Deutsch",
          mode: "native",
          active: false,
          available: true,
        },
        {
          code: "pt-BR",
          label: "Portuguese (Brazil)",
          mode: "native",
          active: false,
          available: true,
        },
        {
          code: "pt",
          label: "Portuguese",
          mode: "native",
          active: false,
          available: true,
        },
      ],
    }));

    expect(controller.languageOptions.filter((option) => option.code === "de-DE")).toHaveLength(1);
    expect(controller.languageOptions.filter((option) => option.code === "de")).toHaveLength(0);
    expect(controller.languageOptions.filter((option) => option.code === "pt-BR")).toHaveLength(1);
    expect(controller.languageOptions.filter((option) => option.code === "pt")).toHaveLength(1);
  });

  it("defaults the visible selection to the current page language", async () => {
    const { createProductionLanguageController } =
      await import("../production-language-controller.svelte");
    const controller = createProductionLanguageController(() => ({
      capability: createCapability(),
      defaultTargetLanguage: "zh-CN",
      entries: createEntries(),
    }));

    expect(controller.languageOptions.find((option) => option.code === "en")).toEqual(
      expect.objectContaining({
        active: true,
        current: true,
        selected: true,
      }),
    );
    expect(controller.selectedTargetLanguage).toBe("en");
  });

  it("selects the base language row when the current page language is a regional variant", async () => {
    const { createProductionLanguageController } =
      await import("../production-language-controller.svelte");
    const controller = createProductionLanguageController(() => ({
      capability: {
        ...createCapability(),
        pageLang: "en-US",
      },
      defaultTargetLanguage: "zh-CN",
      entries: [],
    }));

    expect(controller.languageOptions.find((option) => option.code === "en")).toEqual(
      expect.objectContaining({
        current: true,
        selected: true,
      }),
    );
    expect(controller.languageOptions.find((option) => option.code === "en-US")).toBeUndefined();
  });

  it("keeps the visible selection on the current page language after settings sync", async () => {
    const { createProductionLanguageController } =
      await import("../production-language-controller.svelte");
    const controller = createProductionLanguageController(() => ({
      capability: createCapability(),
      defaultTargetLanguage: "zh-CN",
      entries: createEntries(),
    }));

    const cleanup = controller.mount();
    await vi.waitFor(() => {
      expect(mocks.getAppSettingsSnapshot).toHaveBeenCalled();
    });

    expect(controller.languageOptions.find((option) => option.code === "en")).toEqual(
      expect.objectContaining({
        current: true,
        selected: true,
      }),
    );
    expect(controller.languageOptions.find((option) => option.code === "zh-CN")).toEqual(
      expect.objectContaining({ selected: false }),
    );
    expect(controller.selectedTargetLanguage).toBe("en");

    cleanup();
  });

  it("selects the stored fallback target language when no progress is active", async () => {
    let statusListener: ((payload: LanguageStatusMessage["payload"]) => void) | undefined;
    mocks.subscribeActiveTabLanguageStatus.mockImplementation(
      (listener: (payload: LanguageStatusMessage["payload"]) => void) => {
        statusListener = listener;
        return vi.fn();
      },
    );
    const { createProductionLanguageController } =
      await import("../production-language-controller.svelte");
    const controller = createProductionLanguageController(() => ({
      capability: createCapability(),
      defaultTargetLanguage: "zh-CN",
      entries: createEntries(),
    }));

    const cleanup = controller.mount();
    statusListener?.({
      status: "fallback",
      targetLanguage: "zh-CN",
      detail: "No Chinese version was found. We'll use private local translation.",
    });

    expect(controller.languageOptions.find((option) => option.code === "en")).toEqual(
      expect.objectContaining({
        current: false,
        selected: false,
      }),
    );
    expect(controller.languageOptions.find((option) => option.code === "zh-CN")).toEqual(
      expect.objectContaining({
        busy: false,
        current: true,
        progressPercent: undefined,
        selected: true,
        statusLabel: undefined,
      }),
    );
    expect(controller.selectedTargetLanguage).toBe("zh-CN");

    cleanup();
  });

  it("does not run the switch flow when the current page language row is selected", async () => {
    const { createProductionLanguageController } =
      await import("../production-language-controller.svelte");
    const controller = createProductionLanguageController(() => ({
      capability: createCapability(),
      defaultTargetLanguage: "zh-CN",
      entries: createEntries(),
    }));

    await controller.handleLanguageSelect("en");

    expect(mocks.setDefaultTargetLanguage).not.toHaveBeenCalled();
    expect(mocks.requestLanguageSwitch).not.toHaveBeenCalled();
    expect(controller.languageOptions.find((option) => option.code === "en")).toEqual(
      expect.objectContaining({ selected: true }),
    );
  });

  it("switches the selected page language without persisting the default target language", async () => {
    const { createProductionLanguageController } =
      await import("../production-language-controller.svelte");
    const controller = createProductionLanguageController(() => ({
      capability: createCapability(),
      defaultTargetLanguage: "zh-CN",
      entries: [],
    }));

    await controller.handleLanguageSelect("de");

    expect(mocks.setDefaultTargetLanguage).not.toHaveBeenCalled();
    expect(mocks.requestLanguageSwitch).toHaveBeenCalledWith("de");
    expect(controller.selectedTargetLanguage).toBe("de");
    expect(controller.languageOptions.find((option) => option.code === "en")).toEqual(
      expect.objectContaining({ current: false, selected: false }),
    );
    expect(controller.languageOptions.find((option) => option.code === "de")).toEqual(
      expect.objectContaining({ current: true, selected: true }),
    );
  });

  it("keeps the displayed language selected while the next fallback target is busy", async () => {
    let resolveFrenchSwitch: (() => void) | undefined;
    mocks.requestLanguageSwitch
      .mockResolvedValueOnce({
        status: "fallback",
        targetLanguage: "zh-CN",
        capability: createCapability(),
        entries: createEntries(),
      })
      .mockReturnValueOnce(
        new Promise((resolve) => {
          resolveFrenchSwitch = () => {
            resolve({
              status: "fallback",
              targetLanguage: "fr",
              capability: createCapability(),
              entries: createEntries(),
            });
          };
        }),
      );
    const { createProductionLanguageController } =
      await import("../production-language-controller.svelte");
    const controller = createProductionLanguageController(() => ({
      capability: createCapability(),
      defaultTargetLanguage: "zh-CN",
      entries: createEntries(),
    }));

    await controller.handleLanguageSelect("zh-CN");

    expect(mocks.requestLanguageSwitch).toHaveBeenCalledWith("zh-CN");
    expect(controller.languageOptions.find((option) => option.code === "zh-CN")).toEqual(
      expect.objectContaining({ current: true, selected: true }),
    );
    expect(controller.languageOptions.find((option) => option.code === "en")).toEqual(
      expect.objectContaining({ current: false, selected: false }),
    );

    const frenchSelection = controller.handleLanguageSelect("fr");

    await vi.waitFor(() => {
      expect(mocks.requestLanguageSwitch).toHaveBeenCalledWith("fr");
    });
    expect(controller.languageOptions.find((option) => option.code === "zh-CN")).toEqual(
      expect.objectContaining({ current: true, selected: true }),
    );
    expect(controller.languageOptions.find((option) => option.code === "fr")).toEqual(
      expect.objectContaining({ busy: true, current: false, selected: false }),
    );

    resolveFrenchSwitch?.();
    await frenchSelection;

    expect(controller.languageOptions.find((option) => option.code === "fr")).toEqual(
      expect.objectContaining({ current: true, selected: true }),
    );
  });

  it("does not run the switch flow when the current displayed language row is selected", async () => {
    mocks.requestLanguageSwitch.mockResolvedValueOnce({
      status: "fallback",
      targetLanguage: "zh-CN",
      capability: createCapability(),
      entries: createEntries(),
    });
    const { createProductionLanguageController } =
      await import("../production-language-controller.svelte");
    const controller = createProductionLanguageController(() => ({
      capability: createCapability(),
      defaultTargetLanguage: "zh-CN",
      entries: createEntries(),
    }));

    await controller.handleLanguageSelect("zh-CN");
    const switchCallCount = mocks.requestLanguageSwitch.mock.calls.length;
    const settingsCallCount = mocks.setDefaultTargetLanguage.mock.calls.length;

    await controller.handleLanguageSelect("zh-CN");

    expect(mocks.requestLanguageSwitch).toHaveBeenCalledTimes(switchCallCount);
    expect(mocks.setDefaultTargetLanguage).toHaveBeenCalledTimes(settingsCallCount);
    expect(controller.languageOptions.find((option) => option.code === "zh-CN")).toEqual(
      expect.objectContaining({ selected: true }),
    );
  });

  it("localizes failed switch detail to the selected language", async () => {
    mocks.requestLanguageSwitch.mockRejectedValueOnce(new Error("WASM NMT model download failed."));
    const { createProductionLanguageController } =
      await import("../production-language-controller.svelte");
    const controller = createProductionLanguageController(() => ({
      capability: createCapability(),
      defaultTargetLanguage: "zh-CN",
      entries: createEntries(),
    }));

    await controller.handleLanguageSelect("zh-CN");

    expect(controller.languageOptions.find((option) => option.code === "zh-CN")).toEqual(
      expect.objectContaining({
        errorDetail: "所选翻译引擎尚未就绪，或不支持当前语言对。",
        failed: true,
      }),
    );
  });

  it("localizes route failure detail to Japanese when Japanese is selected", async () => {
    mocks.requestLanguageSwitch.mockRejectedValueOnce(
      new Error(
        "The active translation provider is not ready or compatible with the requested language pair.",
      ),
    );
    const { createProductionLanguageController } =
      await import("../production-language-controller.svelte");
    const controller = createProductionLanguageController(() => ({
      capability: createCapability(),
      defaultTargetLanguage: "zh-CN",
      entries: createEntries(),
    }));

    await controller.handleLanguageSelect("ja");

    expect(controller.languageOptions.find((option) => option.code === "ja")).toEqual(
      expect.objectContaining({
        errorDetail:
          "選択した翻訳エンジンはまだ準備できていないか、この言語ペアに対応していません。",
        failed: true,
      }),
    );
    expect(
      controller.languageOptions.find((option) => option.code === "ja")?.errorDetail,
    ).not.toContain("active translation provider");
  });

  it("exposes progress from language status updates", async () => {
    let statusListener: ((payload: LanguageStatusMessage["payload"]) => void) | undefined;
    mocks.subscribeActiveTabLanguageStatus.mockImplementation(
      (listener: (payload: LanguageStatusMessage["payload"]) => void) => {
        statusListener = listener;
        return vi.fn();
      },
    );
    const { createProductionLanguageController } =
      await import("../production-language-controller.svelte");
    const controller = createProductionLanguageController(() => ({
      capability: createCapability(),
      defaultTargetLanguage: "zh-CN",
      entries: [],
    }));

    const cleanup = controller.mount();
    statusListener?.({
      status: "fallback",
      targetLanguage: "de",
      translationProgress: {
        state: "running",
        translatedNodes: 4,
        totalNodes: 10,
        percentage: 40,
      },
    });

    expect(controller.progressPercent).toBe(40);
    expect(controller.selectedTargetLanguage).toBe("de");
    expect(controller.languageOptions.find((option) => option.code === "en")).toEqual(
      expect.objectContaining({
        current: true,
        selected: true,
      }),
    );
    expect(controller.languageOptions.find((option) => option.code === "de")).toEqual(
      expect.objectContaining({
        busy: true,
        progressPercent: 40,
        selected: false,
      }),
    );

    cleanup();
  });

  it("shows progress on the default target language row while translating", async () => {
    let statusListener: ((payload: LanguageStatusMessage["payload"]) => void) | undefined;
    mocks.subscribeActiveTabLanguageStatus.mockImplementation(
      (listener: (payload: LanguageStatusMessage["payload"]) => void) => {
        statusListener = listener;
        return vi.fn();
      },
    );
    const { createProductionLanguageController } =
      await import("../production-language-controller.svelte");
    const controller = createProductionLanguageController(() => ({
      capability: createCapability(),
      defaultTargetLanguage: "zh-CN",
      entries: [],
    }));

    const cleanup = controller.mount();
    statusListener?.({
      status: "fallback",
      targetLanguage: "zh-CN",
      translationProgress: {
        state: "running",
        translatedNodes: 4,
        totalNodes: 10,
        percentage: 40,
      },
    });

    expect(controller.languageOptions.find((option) => option.code === "zh-CN")).toEqual(
      expect.objectContaining({
        busy: true,
        progressPercent: 40,
        statusLabel: "40%",
      }),
    );

    cleanup();
  });

  it("selects the completed fallback target and clears stale completed progress", async () => {
    let statusListener: ((payload: LanguageStatusMessage["payload"]) => void) | undefined;
    mocks.subscribeActiveTabLanguageStatus.mockImplementation(
      (listener: (payload: LanguageStatusMessage["payload"]) => void) => {
        statusListener = listener;
        return vi.fn();
      },
    );
    const { createProductionLanguageController } =
      await import("../production-language-controller.svelte");
    const controller = createProductionLanguageController(() => ({
      capability: createCapability(),
      defaultTargetLanguage: "zh-CN",
      entries: [],
    }));

    const cleanup = controller.mount();
    statusListener?.({
      status: "fallback",
      targetLanguage: "zh-CN",
      translationProgress: {
        state: "complete",
        translatedNodes: 10,
        totalNodes: 10,
        percentage: 100,
      },
    });

    expect(controller.progressPercent).toBeUndefined();
    expect(controller.languageOptions.find((option) => option.code === "en")).toEqual(
      expect.objectContaining({
        busy: false,
        current: false,
        selected: false,
        statusLabel: undefined,
      }),
    );
    expect(controller.languageOptions.find((option) => option.code === "zh-CN")).toEqual(
      expect.objectContaining({
        busy: false,
        current: true,
        progressPercent: undefined,
        selected: true,
        statusLabel: undefined,
      }),
    );

    cleanup();
  });

  it("marks the target language row busy when progress is still at zero percent", async () => {
    let statusListener: ((payload: LanguageStatusMessage["payload"]) => void) | undefined;
    mocks.subscribeActiveTabLanguageStatus.mockImplementation(
      (listener: (payload: LanguageStatusMessage["payload"]) => void) => {
        statusListener = listener;
        return vi.fn();
      },
    );
    const { createProductionLanguageController } =
      await import("../production-language-controller.svelte");
    const controller = createProductionLanguageController(() => ({
      capability: createCapability(),
      defaultTargetLanguage: "zh-CN",
      entries: [],
    }));

    const cleanup = controller.mount();
    statusListener?.({
      status: "fallback",
      targetLanguage: "de",
      translationProgress: {
        state: "running",
        translatedNodes: 0,
        totalNodes: 10,
        percentage: 0,
      },
    });

    expect(controller.languageOptions.find((option) => option.code === "de")).toEqual(
      expect.objectContaining({
        busy: true,
        progressPercent: 0,
        selected: false,
      }),
    );

    cleanup();
  });

  it("does not start duplicate language selection requests while busy", async () => {
    let resolveSwitch: (() => void) | undefined;
    mocks.requestLanguageSwitch.mockReturnValue(
      new Promise((resolve) => {
        resolveSwitch = () => {
          resolve({
            status: "fallback",
            targetLanguage: "de",
            capability: createCapability(),
            entries: createEntries(),
          });
        };
      }),
    );
    const { createProductionLanguageController } =
      await import("../production-language-controller.svelte");
    const controller = createProductionLanguageController(() => ({
      capability: createCapability(),
      defaultTargetLanguage: "zh-CN",
      entries: [],
    }));

    const firstSelection = controller.handleLanguageSelect("de");
    const secondSelection = controller.handleLanguageSelect("fr");

    await vi.waitFor(() => {
      expect(mocks.requestLanguageSwitch).toHaveBeenCalledTimes(1);
    });

    resolveSwitch?.();
    await firstSelection;
    await secondSelection;
  });
});

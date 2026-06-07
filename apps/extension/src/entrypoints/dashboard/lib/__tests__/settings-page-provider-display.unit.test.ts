import { describe, expect, it } from "vite-plus/test";

import {
  getProviderCategory,
  getProviderDisplayDescription,
  getProviderDisplayState,
  getProviderEngineTypeSummary,
  getProviderModelStatusLabel,
  getProviderNetworkRequirementLabel,
  getProviderRuntimeLocationLabel,
  getProviderTypeLabel,
  matchesProviderFilter,
} from "../settings-page-provider-display";
import { DEFAULT_DASHBOARD_TRANSLATOR } from "../dashboard-i18n";
import type {
  ProviderWorkspaceCardModel,
  ProviderWorkspaceConfigItemModel,
} from "../settings-page-model";

function createCard(
  overrides: Partial<ProviderWorkspaceCardModel> = {},
): ProviderWorkspaceCardModel {
  return {
    providerId: "ollama",
    label: "Ollama",
    description: "Local model server",
    badges: ["local"],
    statusLabel: "Ready",
    statusTone: "success",
    connectLabel: "Connected",
    disconnectLabel: "Disconnect",
    connectKind: "local-server",
    connected: true,
    isActiveTranslationProvider: false,
    selectable: true,
    hasTranslationProviderConfig: true,
    hasAiConfig: false,
    ...overrides,
  };
}

function createItem(
  overrides: Partial<ProviderWorkspaceConfigItemModel> = {},
): ProviderWorkspaceConfigItemModel {
  return {
    providerId: "ollama",
    label: "Ollama",
    description: "Local model server",
    badges: ["local"],
    statusLabel: "Ready",
    statusTone: "success",
    translationProvider: {
      id: "ollama",
      groupId: "local-llm",
      name: "Ollama",
      role: "Fallback provider",
      description: "Local model server",
      providerClass: "Local Server",
      state: "ready",
      detail: "Ready",
      actionLabel: "Ready",
      badges: ["local"],
      isActive: false,
      isRemote: false,
      isEnabled: false,
      transport: "http-api",
      baseUrl: "http://127.0.0.1:11434",
      model: "llama3.2",
      configFields: [],
      webllmModelLoad: null,
      wasmNmtModelLoad: null,
    },
    aiProvider: null,
    connect: {
      kind: "local-server",
      title: "Ollama",
      description: "Local model server",
      primaryLabel: "Connect",
      hasCredential: false,
    },
    ...overrides,
  };
}

describe("settings page provider display", () => {
  const i18n = DEFAULT_DASHBOARD_TRANSLATOR;

  it("classifies provider card states without depending on Svelte component state", () => {
    expect(
      getProviderDisplayState({
        card: createCard({ isActiveTranslationProvider: true }),
        item: createItem({
          translationProvider: {
            ...createItem().translationProvider!,
            isActive: true,
            isEnabled: true,
          },
        }),
        i18n,
      }),
    ).toEqual(
      expect.objectContaining({
        kind: "current_default",
        tone: "success",
        primaryAction: "configure",
        secondaryActionLabel: "",
      }),
    );

    expect(
      getProviderDisplayState({
        card: createCard({ connected: false, connectKind: "translation-api-key" }),
        item: createItem(),
        i18n,
      }),
    ).toEqual(expect.objectContaining({ kind: "disconnected", primaryAction: "connect" }));

    expect(
      getProviderDisplayState({
        card: createCard({
          connected: false,
          connectKind: "translation-api-key",
          statusLabel: "Checking",
          statusTone: "accent",
        }),
        item: createItem({
          statusLabel: "Checking",
          statusTone: "accent",
          translationProvider: {
            ...createItem().translationProvider!,
            state: "checking",
          },
        }),
        i18n,
      }),
    ).toEqual(expect.objectContaining({ kind: "disconnected", primaryAction: "connect" }));

    expect(
      getProviderDisplayState({
        card: createCard(),
        item: createItem({
          translationProvider: {
            ...createItem().translationProvider!,
            webllmModelLoad: {
              action: "initialize",
              actionLabel: "Download model",
              busy: false,
              cached: false,
              detail: "",
              elapsedLabel: "",
              model: "gemini-nano",
              progressPercent: 0,
              ready: false,
              runtimeModel: "",
              status: "download-required",
              statusLabel: "Not loaded",
            },
          },
        }),
        i18n,
      }),
    ).toEqual(expect.objectContaining({ kind: "missing_model", primaryAction: "download-model" }));

    expect(
      getProviderDisplayState({
        card: createCard({ selectable: false, disabledReason: "Unsupported pair" }),
        item: createItem(),
        i18n,
      }),
    ).toEqual(expect.objectContaining({ kind: "unavailable", primaryAction: "view-reason" }));

    expect(
      getProviderDisplayState({
        card: createCard(),
        item: createItem({
          translationProvider: {
            ...createItem().translationProvider!,
            isEnabled: true,
          },
        }),
        i18n,
      }),
    ).toEqual(expect.objectContaining({ kind: "enabled", primaryAction: "set-default" }));
  });

  it("describes provider type, location, network, and category from shared item metadata", () => {
    const webllm = createItem({
      providerId: "webllm",
      translationProvider: {
        ...createItem().translationProvider!,
        id: "webllm",
        groupId: "local-llm",
        model: "gemini-nano",
      },
    });
    const remote = createItem({
      providerId: "deepl",
      translationProvider: {
        ...createItem().translationProvider!,
        id: "deepl",
        groupId: "remote-api",
        isRemote: true,
      },
    });

    expect(getProviderTypeLabel(webllm, i18n)).toBe(i18n.t("settings.provider.localWebGpu"));
    expect(getProviderRuntimeLocationLabel(webllm, i18n)).toBe(
      i18n.t("settings.provider.runtimeLocation.browserLocal"),
    );
    expect(getProviderNetworkRequirementLabel(webllm, i18n)).toBe(
      i18n.t("settings.provider.network.notRequired"),
    );
    expect(getProviderEngineTypeSummary(webllm, i18n)).toBe(
      i18n.t("settings.provider.engineType.browserLlm"),
    );
    expect(getProviderCategory({ item: webllm })).toBe("local");
    expect(getProviderCategory({ item: remote })).toBe("cloud");
    expect(matchesProviderFilter({ filter: "llm", item: webllm })).toBe(true);
    expect(matchesProviderFilter({ filter: "local", item: remote })).toBe(false);
  });

  it("keeps model status and provider descriptions reusable outside Svelte", () => {
    const wasm = createItem({
      providerId: "wasm-nmt",
      translationProvider: {
        ...createItem().translationProvider!,
        id: "wasm-nmt",
        groupId: "offline",
        model: "",
        wasmNmtModelLoad: {
          action: "initialize",
          actionLabel: "Download language pair",
          busy: false,
          cached: false,
          detail: "",
          pairLabel: "en -> zh-CN",
          progressPercent: 0,
          ready: false,
          status: "download-required",
          statusLabel: "Not downloaded",
          targetLanguage: "zh-CN",
        },
      },
    });

    expect(getProviderModelStatusLabel(wasm, i18n)).toBe("Not downloaded");
    expect(getProviderDisplayDescription("wasm-nmt", i18n)).toBe(
      i18n.t("settings.provider.description.wasmNmt"),
    );
  });
});

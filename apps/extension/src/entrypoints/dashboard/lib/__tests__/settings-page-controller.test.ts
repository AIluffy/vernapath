import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import type { AppSettingsSummary } from "../app-settings-summary";

const mocks = vi.hoisted(() => ({
  connectWebLlmProvider: vi.fn(),
  getAppSettingsSummary: vi.fn(),
  getWebLlmModelOptions: vi.fn(),
  initializeWasmNmtProvider: vi.fn(),
  initializeWebLlmProvider: vi.fn(),
  registerDashboardTabSync: vi.fn(),
  retryWasmNmtProvider: vi.fn(),
  subscribeSettingsSummaryInvalidations: vi.fn(),
}));

vi.mock("../app-settings-actions", () => ({
  connectWebLlmProvider: mocks.connectWebLlmProvider,
  initializeWasmNmtProvider: mocks.initializeWasmNmtProvider,
  initializeWebLlmProvider: mocks.initializeWebLlmProvider,
  retryWasmNmtProvider: mocks.retryWasmNmtProvider,
}));

vi.mock("../app-settings-summary", () => ({
  getAppSettingsSummary: mocks.getAppSettingsSummary,
}));

vi.mock("../dashboard-storage-subscriptions", () => ({
  subscribeSettingsSummaryInvalidations: mocks.subscribeSettingsSummaryInvalidations,
}));

vi.mock("../dashboard-tab-sync", () => ({
  registerDashboardTabSync: mocks.registerDashboardTabSync,
}));

vi.mock("~/lib/domains/ai/webllm-catalog", () => ({
  getWebLlmModelOptions: mocks.getWebLlmModelOptions,
}));

import { createSettingsPageController } from "../settings-page-controller.svelte";

function createSummary(label = "summary"): AppSettingsSummary {
  return {
    runtime: {
      releaseChecklist: [],
    },
    settings: {
      label,
    },
  } as unknown as AppSettingsSummary;
}

async function flushPromises() {
  await new Promise((resolve) => setTimeout(resolve, 0));
}

describe("settings page controller", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal("$state", <T>(value: T) => value);
    vi.stubGlobal(
      "$derived",
      Object.assign(<T>(value: T) => value, {
        by: <T>(fn: () => T) => fn(),
      }),
    );

    mocks.connectWebLlmProvider.mockResolvedValue(createSummary("webllm-connect"));
    mocks.getAppSettingsSummary.mockResolvedValue(createSummary());
    mocks.getWebLlmModelOptions.mockResolvedValue([]);
    mocks.initializeWasmNmtProvider.mockResolvedValue(createSummary("wasm-init"));
    mocks.initializeWebLlmProvider.mockResolvedValue(createSummary("webllm-init"));
    mocks.registerDashboardTabSync.mockReturnValue(vi.fn());
    mocks.retryWasmNmtProvider.mockResolvedValue(createSummary("wasm-retry"));
    mocks.subscribeSettingsSummaryInvalidations.mockReturnValue(vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("loads the WebLLM catalog once when the engines section opens and reports runtime failures", async () => {
    mocks.getWebLlmModelOptions.mockRejectedValueOnce(new TypeError("fetch failed"));
    const controller = createSettingsPageController(() => ({}));

    controller.setActiveSection("engines");
    controller.setActiveSection("engines");
    await flushPromises();

    expect(mocks.getWebLlmModelOptions).toHaveBeenCalledTimes(1);
    expect(controller.errorNotice).toEqual(
      expect.objectContaining({
        dismissible: true,
        title: "Cannot connect service",
        variant: "error",
      }),
    );
    expect(controller.errorNotice?.actions?.map((action) => action.label)).toEqual([
      "Retry",
      "View diagnostics",
    ]);
  });

  it("classifies WASM NMT action failures as registry errors and returns false", async () => {
    mocks.initializeWasmNmtProvider.mockRejectedValueOnce(new Error("registry unavailable"));
    const controller = createSettingsPageController(() => ({}));

    const result = await controller.settingsActions.providerWorkspace.onInitializeWasm();

    expect(result).toBe(false);
    expect(controller.errorNotice).toEqual(
      expect.objectContaining({
        title: "Cannot connect model registry",
        variant: "error",
      }),
    );
    expect(controller.busyAction).toBe("");
  });

  it("keeps runtime action toast labels on success and preserves notices on failure", async () => {
    const onToast = vi.fn();
    const controller = createSettingsPageController(() => ({ onToast }));

    await expect(controller.settingsActions.providerWorkspace.onInitializeWebLlm()).resolves.toBe(
      true,
    );
    expect(onToast).toHaveBeenCalledWith({
      description: "WebLLM model download triggered.",
      title: "Updated",
      variant: "success",
    });

    mocks.retryWasmNmtProvider.mockRejectedValueOnce(new Error("registry unavailable"));
    await expect(controller.settingsActions.providerWorkspace.onRetryWasm()).resolves.toBe(false);
    expect(controller.errorNotice).toEqual(
      expect.objectContaining({
        title: "Cannot connect model registry",
        variant: "error",
      }),
    );
  });

  it("loads summary on mount and cleans up storage and tab sync subscriptions", async () => {
    const unsubscribeStorage = vi.fn();
    const stopTabSync = vi.fn();
    mocks.subscribeSettingsSummaryInvalidations.mockReturnValueOnce(unsubscribeStorage);
    mocks.registerDashboardTabSync.mockReturnValueOnce(stopTabSync);
    vi.stubGlobal("window", {
      clearTimeout: vi.fn(),
      setTimeout: vi.fn(),
    });
    const controller = createSettingsPageController(() => ({}));

    const cleanup = controller.mount();
    await flushPromises();
    cleanup();

    expect(mocks.getAppSettingsSummary).toHaveBeenCalledTimes(1);
    expect(mocks.subscribeSettingsSummaryInvalidations).toHaveBeenCalledTimes(1);
    expect(mocks.registerDashboardTabSync).toHaveBeenCalledTimes(1);
    expect(unsubscribeStorage).toHaveBeenCalledTimes(1);
    expect(stopTabSync).toHaveBeenCalledTimes(1);
  });
});

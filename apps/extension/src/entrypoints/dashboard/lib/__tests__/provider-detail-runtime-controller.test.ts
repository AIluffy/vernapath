import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import type {
  ProviderWorkspaceConfigItemModel,
  TranslationProviderCardModel,
  WebLlmConnectionModelItem,
} from "../settings-page-model";
import { createProviderDetailRuntimeController } from "../provider-detail-runtime-controller.svelte";

let capturedEffects: Array<() => void> = [];

function createActions(overrides: Record<string, unknown> = {}) {
  return {
    onCancelWebLlm: vi.fn(),
    onConnectWebLlmRuntime: vi.fn(),
    onInitializeWasm: vi.fn(),
    onInitializeWebLlm: vi.fn(),
    onProviderConfigFieldChange: vi.fn(),
    onRetryWasm: vi.fn(),
    onRetryWebLlm: vi.fn(),
    ...overrides,
  } as any;
}

function createWebLlmModel(
  overrides: Partial<WebLlmConnectionModelItem> = {},
): WebLlmConnectionModelItem {
  return {
    action: "initialize",
    actionLabel: "Download",
    browserEmbedded: false,
    cached: false,
    contextLabel: "4k",
    detailLabel: "Local",
    icon: "hard-drive",
    label: "Qwen",
    runtimeSelected: false,
    selectable: true,
    selected: false,
    sizeLabel: "1 GB",
    statusLabel: "Not downloaded",
    value: "qwen",
    ...overrides,
  };
}

function createProviderItem(
  overrides: Partial<ProviderWorkspaceConfigItemModel> = {},
): ProviderWorkspaceConfigItemModel {
  return {
    badges: [],
    connect: {
      description: "Connect WebLLM",
      hasCredential: false,
      kind: "runtime",
      primaryLabel: "Connect",
      title: "WebLLM",
    },
    description: "Browser model",
    label: "WebLLM",
    providerId: "webllm",
    statusLabel: "Ready",
    statusTone: "success",
    aiProvider: null,
    translationProvider: {
      actionLabel: "Configure",
      badges: [],
      configFields: [],
      description: "Browser model",
      detail: "Ready",
      groupId: "local",
      id: "webllm",
      isActive: true,
      isEnabled: true,
      isRemote: false,
      name: "WebLLM",
      providerClass: "Local",
      role: "Fallback provider",
      state: "ready",
      wasmNmtModelLoad: null,
      webllmModelLoad: null,
    } as unknown as TranslationProviderCardModel,
    webllmConnection: {
      discoverUrl: "",
      effectiveSystemPrompt: "",
      models: [],
      runtimeModel: "old-model",
      selectedModel: "old-model",
    },
    ...overrides,
  };
}

function createWasmProviderItem(pairLabel = "en -> zh-CN"): ProviderWorkspaceConfigItemModel {
  return createProviderItem({
    providerId: "wasm-nmt",
    label: "WASM NMT",
    translationProvider: {
      actionLabel: "Load",
      badges: [],
      configFields: [],
      description: "WASM NMT",
      detail: "Download required",
      groupId: "local",
      id: "wasm-nmt",
      isActive: true,
      isEnabled: true,
      isRemote: false,
      loadPolicy: "on-select",
      name: "WASM NMT",
      providerClass: "Local",
      role: "Fallback provider",
      state: "download-required",
      webllmModelLoad: null,
      wasmNmtModelLoad: {
        action: "initialize",
        actionLabel: "Download",
        busy: false,
        cached: false,
        detail: "Download required",
        elapsedLabel: "",
        pairLabel,
        progressPercent: 0,
        ready: false,
        status: "download-required",
        statusLabel: "Not downloaded",
        targetLanguage: "zh-CN",
      },
    } as unknown as TranslationProviderCardModel,
  });
}

describe("provider detail runtime controller", () => {
  beforeEach(() => {
    capturedEffects = [];
    vi.stubGlobal("$state", <T>(value: T) => value);
    vi.stubGlobal(
      "$derived",
      Object.assign(<T>(value: T) => value, {
        by: <T>(fn: () => T) => fn(),
      }),
    );
    vi.stubGlobal("$effect", (fn: () => void) => {
      capturedEffects.push(fn);
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("auto-initializes WASM NMT once per runtime key and skips busy states", () => {
    const actions = createActions();
    const input = {
      actions,
      busy: false,
      item: createWasmProviderItem(),
    };
    createProviderDetailRuntimeController(() => input);

    capturedEffects[0]?.();
    capturedEffects[0]?.();
    expect(actions.onInitializeWasm).toHaveBeenCalledTimes(1);

    input.item = createWasmProviderItem("en -> ja");
    capturedEffects[0]?.();
    expect(actions.onInitializeWasm).toHaveBeenCalledTimes(2);

    input.busy = true;
    input.item = createWasmProviderItem("en -> de");
    capturedEffects[0]?.();
    expect(actions.onInitializeWasm).toHaveBeenCalledTimes(2);
  });

  it("saves a WebLLM model before running its action and stops when save fails", async () => {
    const actions = createActions({
      onProviderConfigFieldChange: vi.fn(async () => false),
    });
    const controller = createProviderDetailRuntimeController(() => ({
      actions,
      item: createProviderItem(),
    }));
    const event = { stopPropagation: vi.fn() };

    await controller.handleWebLlmModelAction(
      createWebLlmModel({ action: "initialize", value: "new-model" }),
      event,
    );

    expect(event.stopPropagation).toHaveBeenCalledTimes(1);
    expect(actions.onProviderConfigFieldChange).toHaveBeenCalledWith(
      "webllm",
      "model",
      "new-model",
      true,
    );
    expect(actions.onInitializeWebLlm).not.toHaveBeenCalled();
    expect(actions.onRetryWebLlm).not.toHaveBeenCalled();
  });

  it("prevents duplicate WebLLM action, cancel, and refresh submissions", async () => {
    let resolveInitialize: () => void = () => undefined;
    let resolveCancel: () => void = () => undefined;
    let resolveRefresh: () => void = () => undefined;
    const actions = createActions({
      onCancelWebLlm: vi.fn(
        () =>
          new Promise<void>((resolve) => {
            resolveCancel = resolve;
          }),
      ),
      onConnectWebLlmRuntime: vi.fn(
        () =>
          new Promise<void>((resolve) => {
            resolveRefresh = resolve;
          }),
      ),
      onInitializeWebLlm: vi.fn(
        () =>
          new Promise<void>((resolve) => {
            resolveInitialize = resolve;
          }),
      ),
    });
    const controller = createProviderDetailRuntimeController(() => ({
      actions,
      item: createProviderItem(),
    }));
    const selectedModel = createWebLlmModel({
      action: "initialize",
      value: "old-model",
    });

    const firstAction = controller.handleWebLlmModelAction(selectedModel);
    const secondAction = controller.handleWebLlmModelAction(selectedModel);
    expect(controller.webLlmModelActionSubmitting).toBe(true);
    await Promise.resolve();
    expect(actions.onInitializeWebLlm).toHaveBeenCalledTimes(1);
    resolveInitialize();
    await Promise.all([firstAction, secondAction]);
    expect(controller.webLlmModelActionSubmitting).toBe(false);

    const firstCancel = controller.cancelWebLlmLoad();
    const secondCancel = controller.cancelWebLlmLoad();
    expect(controller.webLlmCancelSubmitting).toBe(true);
    expect(actions.onCancelWebLlm).toHaveBeenCalledTimes(1);
    resolveCancel();
    await Promise.all([firstCancel, secondCancel]);
    expect(controller.webLlmCancelSubmitting).toBe(false);

    const firstRefresh = controller.handleWebLlmStatusRefresh();
    const secondRefresh = controller.handleWebLlmStatusRefresh();
    expect(controller.webLlmRefreshSubmitting).toBe(true);
    expect(actions.onConnectWebLlmRuntime).toHaveBeenCalledTimes(1);
    resolveRefresh();
    await Promise.all([firstRefresh, secondRefresh]);
    expect(controller.webLlmRefreshSubmitting).toBe(false);
  });

  it("routes retry and initialize runtime actions to the matching provider actions", async () => {
    const actions = createActions();
    const controller = createProviderDetailRuntimeController(() => ({
      actions,
      item: createProviderItem(),
    }));

    await controller.handleRuntimeAction({
      webllmModelLoad: { action: "retry" },
      wasmNmtModelLoad: { action: "initialize" },
    } as TranslationProviderCardModel);
    await controller.handleRuntimeAction({
      webllmModelLoad: { action: "initialize" },
      wasmNmtModelLoad: { action: "retry" },
    } as TranslationProviderCardModel);

    expect(actions.onRetryWebLlm).toHaveBeenCalledTimes(1);
    expect(actions.onInitializeWebLlm).toHaveBeenCalledTimes(1);
    expect(actions.onInitializeWasm).toHaveBeenCalledTimes(1);
    expect(actions.onRetryWasm).toHaveBeenCalledTimes(1);
  });
});

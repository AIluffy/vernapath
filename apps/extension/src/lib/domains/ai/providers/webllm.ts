import { setStoredAiProviderState } from "~/lib/domains/ai/runtime/model-state";
import type {
  AiGenerateInput,
  AiGenerateResult,
  AiProvider,
  AiProviderExecutionContext,
  AiProviderState,
  AiProviderTaskInput,
  AiTranslateInput,
  AiTranslateResult,
  StoredWebLlmRuntimeState,
} from "~/lib/domains/ai/types";
import {
  DEFAULT_WEBLLM_MODEL,
  DEFAULT_WEBLLM_TRANSLATION_PROMPT,
  GEMINI_NANO_WEBLLM_MODEL,
} from "~/lib/domains/translation/provider-definitions";
import {
  getProviderSettingsEntry,
  getTranslationSettings,
  setProviderModel,
} from "~/lib/domains/translation/settings-store";
import { createTranslationSystemPrompt, createTranslationUserMessage } from "./translation-prompt";

type WebLlmRuntimeModule = typeof import("~/lib/domains/ai/runtime/webllm-runtime");
type WebLlmOffscreenHostModule = typeof import("~/lib/domains/ai/runtime/webllm-offscreen-host");
type BrowserAiGeminiNanoRuntimeModule =
  typeof import("~/lib/domains/ai/runtime/browser-ai-gemini-nano");

let webLlmRuntimeModulePromise: Promise<WebLlmRuntimeModule> | undefined;
let webLlmOffscreenHostModulePromise: Promise<WebLlmOffscreenHostModule> | undefined;
let browserAiGeminiNanoRuntimeModulePromise: Promise<BrowserAiGeminiNanoRuntimeModule> | undefined;

async function getWebLlmTranslationSettings() {
  const settings = await getTranslationSettings();
  const providerConfig = getProviderSettingsEntry(settings, "webllm");
  return {
    enabled: providerConfig.enabled !== false,
    model: providerConfig.model ?? DEFAULT_WEBLLM_MODEL,
    autoWarmup: providerConfig.loadPolicy === "eager",
  };
}

async function setPreferredWebLlmModelSetting(model: string): Promise<void> {
  await setProviderModel("webllm", model);
}

function loadWebLlmRuntime(): Promise<WebLlmRuntimeModule> {
  webLlmRuntimeModulePromise ??= import("~/lib/domains/ai/runtime/webllm-runtime").catch(
    (error: unknown) => {
      webLlmRuntimeModulePromise = undefined;
      throw error;
    },
  );

  return webLlmRuntimeModulePromise;
}

function loadWebLlmOffscreenHost(): Promise<WebLlmOffscreenHostModule> {
  webLlmOffscreenHostModulePromise ??=
    import("~/lib/domains/ai/runtime/webllm-offscreen-host").catch((error: unknown) => {
      webLlmOffscreenHostModulePromise = undefined;
      throw error;
    });

  return webLlmOffscreenHostModulePromise;
}

function loadBrowserAiGeminiNanoRuntime(): Promise<BrowserAiGeminiNanoRuntimeModule> {
  browserAiGeminiNanoRuntimeModulePromise ??=
    import("~/lib/domains/ai/runtime/browser-ai-gemini-nano").catch((error: unknown) => {
      browserAiGeminiNanoRuntimeModulePromise = undefined;
      throw error;
    });

  return browserAiGeminiNanoRuntimeModulePromise;
}

function isOffscreenHost(input?: AiProviderExecutionContext): boolean {
  return input?.currentHost === "offscreen";
}

function isGeminiNanoModel(model: string | undefined): boolean {
  return model === GEMINI_NANO_WEBLLM_MODEL;
}

async function getGeminiNanoRuntimeState(model: string): Promise<StoredWebLlmRuntimeState> {
  return (await loadBrowserAiGeminiNanoRuntime()).getBrowserAiGeminiNanoRuntimeState(model);
}

async function generateWithGeminiNano(input: AiGenerateInput): Promise<AiGenerateResult> {
  return (await loadBrowserAiGeminiNanoRuntime()).generateWithBrowserAiGeminiNano(input);
}

async function translateWithGeminiNano(input: AiTranslateInput): Promise<AiTranslateResult> {
  return (await loadBrowserAiGeminiNanoRuntime()).translateWithBrowserAiGeminiNano(input);
}

export type WebLlmOffscreenTaskInput =
  | {
      task: "webllm.get-state";
      model?: string;
    }
  | {
      task: "webllm.initialize" | "webllm.warmup" | "webllm.retry";
      model: string;
    }
  | {
      task: "webllm.unload";
      model?: string;
    }
  | {
      task: "webllm.generate";
      model: string;
      input: AiGenerateInput;
    };

export type WebLlmOffscreenTaskResult =
  | {
      task:
        | "webllm.get-state"
        | "webllm.initialize"
        | "webllm.warmup"
        | "webllm.retry"
        | "webllm.unload";
      state: StoredWebLlmRuntimeState;
    }
  | {
      task: "webllm.generate";
      state: StoredWebLlmRuntimeState;
      result: AiGenerateResult;
    };

async function toWebLlmProviderState(state: StoredWebLlmRuntimeState): Promise<AiProviderState> {
  return {
    id: "webllm",
    status: state.state,
    available: state.state === "ready",
    message: await getWebLlmProviderMessage(state),
    modelId: state.model,
    updatedAt: Date.now(),
  };
}

async function getWebLlmProviderMessage(state: StoredWebLlmRuntimeState): Promise<string> {
  if (isGeminiNanoModel(state.model)) {
    if (state.state === "ready") {
      return state.progressLabel ?? "Chrome embedded Gemini Nano is ready.";
    }

    if (state.state === "unsupported") {
      return (
        state.lastError ?? "Chrome embedded Gemini Nano is not available in this browser context."
      );
    }

    if (state.state === "error") {
      return state.lastError ?? "Chrome embedded Gemini Nano failed to initialize.";
    }

    return state.progressLabel ?? "Chrome embedded Gemini Nano is waiting for Chrome embedded AI.";
  }

  const { getWebLlmRuntimeMessage } = await loadWebLlmRuntime();
  return getWebLlmRuntimeMessage(state);
}

async function persistWebLlmProviderState(
  state: StoredWebLlmRuntimeState,
): Promise<AiProviderState> {
  const providerState = await toWebLlmProviderState(state);
  await setStoredAiProviderState(providerState);
  return providerState;
}

async function resolveWebLlmConfig(input: AiProviderExecutionContext = {}) {
  const settings = await getWebLlmTranslationSettings();
  return {
    enabled: settings.enabled,
    model: input.model ?? settings.model,
  };
}

function createUnsupportedState(model?: string): AiProviderState {
  return {
    id: "webllm",
    status: "unsupported",
    available: false,
    message: "WebLLM is disabled in settings.",
    modelId: model,
    updatedAt: Date.now(),
  };
}

async function runOffscreenProviderTask(
  input: AiProviderTaskInput,
  model: string,
): Promise<StoredWebLlmRuntimeState> {
  if (isGeminiNanoModel(model)) {
    return getGeminiNanoRuntimeState(model);
  }

  const { getWebLlmHostState, initializeWebLlmHost, warmupWebLlmHost } =
    await loadWebLlmOffscreenHost();

  if (input.task === "provider.get-status") {
    return getWebLlmHostState(model);
  }

  if (input.task === "provider.initialize") {
    return initializeWebLlmHost(model);
  }

  return warmupWebLlmHost(model);
}

async function runBackgroundProviderTask(
  input: AiProviderTaskInput,
  model: string,
): Promise<StoredWebLlmRuntimeState> {
  if (isGeminiNanoModel(model)) {
    return getGeminiNanoRuntimeState(model);
  }

  const { getWebLlmRuntimeState, ensureWebLlmInitialized, warmupWebLlmRuntime } =
    await loadWebLlmRuntime();

  if (input.task === "provider.get-status") {
    return getWebLlmRuntimeState(model);
  }

  if (input.task === "provider.initialize") {
    return ensureWebLlmInitialized(model);
  }

  return warmupWebLlmRuntime(model);
}

async function translateWithOffscreenHost(
  input: AiTranslateInput,
  model: string,
): Promise<AiTranslateResult> {
  if (isGeminiNanoModel(model)) {
    return translateWithGeminiNano(input);
  }

  const { generateWithWebLlmHost } = await loadWebLlmOffscreenHost();
  const generated = await generateWithWebLlmHost(
    {
      system: createTranslationSystemPrompt(input, DEFAULT_WEBLLM_TRANSLATION_PROMPT),
      prompt: createTranslationUserMessage(input),
      model,
    },
    model,
  );

  if (!generated.text.trim()) {
    throw new Error("WebLLM returned an empty translation result.");
  }

  await persistWebLlmProviderState(generated.state);

  return {
    text: generated.text,
    providerId: "webllm",
    model: generated.model,
  };
}

export async function runWebLlmOffscreenTask(
  payload: WebLlmOffscreenTaskInput,
): Promise<WebLlmOffscreenTaskResult> {
  const {
    generateWithWebLlmHost,
    getWebLlmHostState,
    initializeWebLlmHost,
    retryWebLlmHost,
    unloadWebLlmHost,
    warmupWebLlmHost,
  } = await loadWebLlmOffscreenHost();

  if (payload.task === "webllm.get-state") {
    return {
      task: payload.task,
      state: await getWebLlmHostState(payload.model),
    };
  }

  if (payload.task === "webllm.initialize") {
    return {
      task: payload.task,
      state: await initializeWebLlmHost(payload.model),
    };
  }

  if (payload.task === "webllm.warmup") {
    return {
      task: payload.task,
      state: await warmupWebLlmHost(payload.model),
    };
  }

  if (payload.task === "webllm.retry") {
    return {
      task: payload.task,
      state: await retryWebLlmHost(payload.model),
    };
  }

  if (payload.task === "webllm.unload") {
    return {
      task: payload.task,
      state: await unloadWebLlmHost(payload.model),
    };
  }

  if (payload.task !== "webllm.generate") {
    const unsupportedTask = (payload as { task: string }).task;
    throw new Error(`Unsupported WebLLM offscreen task: ${unsupportedTask}`);
  }

  const generated = await generateWithWebLlmHost(payload.input, payload.model);
  return {
    task: payload.task,
    state: generated.state,
    result: {
      text: generated.text,
      providerId: "webllm",
      model: generated.model,
      raw: generated.raw,
    },
  };
}

export const webLlmAiProvider: AiProvider & {
  switchModel(newModelId: string, input?: AiProviderExecutionContext): Promise<void>;
} = {
  id: "webllm",
  async isAvailable() {
    const state = await this.getStatus();
    return state.available;
  },
  async getStatus(input) {
    const { enabled, model } = await resolveWebLlmConfig(input);
    if (!enabled) {
      const state = createUnsupportedState(model);
      await setStoredAiProviderState(state);
      return state;
    }

    if (isGeminiNanoModel(model)) {
      return persistWebLlmProviderState(await getGeminiNanoRuntimeState(model));
    }

    if (isOffscreenHost(input)) {
      return persistWebLlmProviderState(
        await (await loadWebLlmOffscreenHost()).getWebLlmHostState(model),
      );
    }

    const { getWebLlmProviderState } = await loadWebLlmRuntime();
    const state = await getWebLlmProviderState(model);
    await setStoredAiProviderState(state);
    return state;
  },
  async ensureReady(input) {
    const { enabled, model } = await resolveWebLlmConfig(input);
    if (!enabled) {
      throw new Error("WebLLM is disabled in settings.");
    }

    if (isGeminiNanoModel(model)) {
      const state = await getGeminiNanoRuntimeState(model);
      if (state.state !== "ready") {
        throw new Error(state.lastError ?? "Gemini Nano is not ready.");
      }

      await persistWebLlmProviderState(state);
      return;
    }

    const state = isOffscreenHost(input)
      ? await (await loadWebLlmOffscreenHost()).initializeWebLlmHost(model)
      : await (await loadWebLlmRuntime()).ensureWebLlmInitialized(model);

    if (state.state !== "ready") {
      throw new Error(state.lastError ?? "WebLLM is not ready.");
    }

    await persistWebLlmProviderState(state);
  },
  async unload(input) {
    const { model } = await resolveWebLlmConfig(input);
    if (isGeminiNanoModel(model)) {
      return;
    }

    if (isOffscreenHost(input)) {
      await (await loadWebLlmOffscreenHost()).unloadWebLlmHost(model);
      return;
    }

    await (await loadWebLlmRuntime()).unloadWebLlmRuntime(model);
  },
  async switchModel(newModelId, input) {
    const { enabled, model: currentModel } = await resolveWebLlmConfig(input);
    if (!enabled) {
      await setPreferredWebLlmModelSetting(newModelId);
      return;
    }

    if (isOffscreenHost(input)) {
      const host = await loadWebLlmOffscreenHost();
      if (!isGeminiNanoModel(currentModel)) {
        await host.unloadWebLlmHost(currentModel);
      }
      await setPreferredWebLlmModelSetting(newModelId);

      if ((await getWebLlmTranslationSettings()).autoWarmup) {
        await this.ensureReady?.({ ...input, model: newModelId });
        return;
      }

      if (!isGeminiNanoModel(newModelId)) {
        await host.unloadWebLlmHost(newModelId);
      }
      return;
    }

    const runtime = await loadWebLlmRuntime();
    if (!isGeminiNanoModel(currentModel)) {
      await runtime.unloadWebLlmRuntime(currentModel);
    }
    await setPreferredWebLlmModelSetting(newModelId);

    if ((await getWebLlmTranslationSettings()).autoWarmup) {
      await this.ensureReady?.({ ...input, model: newModelId });
      return;
    }

    if (!isGeminiNanoModel(newModelId)) {
      await runtime.unloadWebLlmRuntime(newModelId);
    }
  },
  async runTask(input) {
    const { enabled, model } = await resolveWebLlmConfig(input);
    if (!enabled) {
      const state = createUnsupportedState(model);
      await setStoredAiProviderState(state);
      return state;
    }

    const state = isOffscreenHost(input)
      ? await runOffscreenProviderTask(input, model)
      : await runBackgroundProviderTask(input, model);

    return persistWebLlmProviderState(state);
  },
  async generate(input: AiGenerateInput): Promise<AiGenerateResult> {
    const { enabled, model } = await resolveWebLlmConfig(input);
    if (!enabled) {
      throw new Error("WebLLM is disabled in settings.");
    }

    if (isGeminiNanoModel(model)) {
      return generateWithGeminiNano(input);
    }

    if (isOffscreenHost(input)) {
      const generated = await (
        await loadWebLlmOffscreenHost()
      ).generateWithWebLlmHost(input, model);
      await persistWebLlmProviderState(generated.state);

      return {
        text: generated.text,
        providerId: "webllm",
        model: generated.model,
        raw: generated.raw,
      };
    }

    return (await loadWebLlmRuntime()).generateWithWebLlmRuntime(input, model);
  },
  async translate(input: AiTranslateInput): Promise<AiTranslateResult> {
    const { enabled, model } = await resolveWebLlmConfig(input);
    if (!enabled) {
      throw new Error("WebLLM is disabled in settings.");
    }

    if (isGeminiNanoModel(model)) {
      return translateWithGeminiNano(input);
    }

    if (isOffscreenHost(input)) {
      return translateWithOffscreenHost(input, model);
    }

    return (await loadWebLlmRuntime()).translateWithWebLlmRuntime(input, model);
  },
};

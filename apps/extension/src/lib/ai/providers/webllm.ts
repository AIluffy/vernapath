import {
  ensureWebLlmInitialized,
  generateWithWebLlmRuntime,
  getWebLlmProviderState,
  getWebLlmRuntimeState,
  getWebLlmRuntimeMessage,
  translateWithWebLlmRuntime,
  unloadWebLlmRuntime,
  warmupWebLlmRuntime,
} from "~/lib/ai/runtime/webllm-runtime";
import {
  generateWithWebLlmHost,
  getWebLlmHostState,
  initializeWebLlmHost,
  retryWebLlmHost,
  unloadWebLlmHost,
  warmupWebLlmHost,
} from "~/lib/ai/runtime/webllm-offscreen-host";
import { setStoredAiProviderState } from "~/lib/ai/runtime/model-state";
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
} from "~/lib/ai/types";
import { getSettings } from "~/lib/storage/settings";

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

function isOffscreenHost(input?: AiProviderExecutionContext): boolean {
  return input?.currentHost === "offscreen";
}

function toWebLlmProviderState(state: StoredWebLlmRuntimeState): AiProviderState {
  return {
    id: "webllm",
    status: state.state,
    available: state.state === "ready",
    message: getWebLlmRuntimeMessage(state),
    modelId: state.model,
    updatedAt: Date.now(),
  };
}

async function persistWebLlmProviderState(
  state: StoredWebLlmRuntimeState,
): Promise<AiProviderState> {
  const providerState = toWebLlmProviderState(state);
  await setStoredAiProviderState(providerState);
  return providerState;
}

async function resolveWebLlmConfig(input: AiProviderExecutionContext = {}) {
  const settings = await getSettings();
  return {
    enabled: settings.webllmEnabled,
    model: input.model ?? settings.preferredWebllmModel,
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
  if (input.task === "provider.get-status") {
    return getWebLlmRuntimeState(model);
  }

  if (input.task === "provider.initialize") {
    return ensureWebLlmInitialized(model);
  }

  return warmupWebLlmRuntime(model);
}

async function translateWithProviderRuntime(
  input: AiTranslateInput,
  model: string,
): Promise<AiTranslateResult> {
  const result = await webLlmAiProvider.generate({
    system: "Translate the provided text and return only the translated result.",
    prompt: [
      `Target language: ${input.targetLang}`,
      input.sourceLang ? `Source language: ${input.sourceLang}` : undefined,
      input.text,
    ]
      .filter(Boolean)
      .join("\n"),
    model,
    currentHost: input.currentHost,
  });

  if (!result.text.trim()) {
    throw new Error("WebLLM returned an empty translation result.");
  }

  return {
    text: result.text,
    providerId: "webllm",
    model: result.model,
  };
}

export async function runWebLlmOffscreenTask(
  payload: WebLlmOffscreenTaskInput,
): Promise<WebLlmOffscreenTaskResult> {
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
    throw new Error(`Unsupported WebLLM offscreen task: ${payload.task}`);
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

export const webLlmAiProvider: AiProvider = {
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

    if (isOffscreenHost(input)) {
      return persistWebLlmProviderState(await getWebLlmHostState(model));
    }

    const state = await getWebLlmProviderState(model);
    await setStoredAiProviderState(state);
    return state;
  },
  async ensureReady(input) {
    const { enabled, model } = await resolveWebLlmConfig(input);
    if (!enabled) {
      throw new Error("WebLLM is disabled in settings.");
    }

    const state = isOffscreenHost(input)
      ? await initializeWebLlmHost(model)
      : await ensureWebLlmInitialized(model);

    if (state.state !== "ready") {
      throw new Error(state.lastError ?? "WebLLM is not ready.");
    }

    await persistWebLlmProviderState(state);
  },
  async unload(input) {
    const { model } = await resolveWebLlmConfig(input);
    if (isOffscreenHost(input)) {
      await unloadWebLlmHost(model);
      return;
    }

    await unloadWebLlmRuntime(model);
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

    if (isOffscreenHost(input)) {
      const generated = await generateWithWebLlmHost(input, model);
      await persistWebLlmProviderState(generated.state);

      return {
        text: generated.text,
        providerId: "webllm",
        model: generated.model,
        raw: generated.raw,
      };
    }

    return generateWithWebLlmRuntime(input, model);
  },
  async translate(input: AiTranslateInput): Promise<AiTranslateResult> {
    const { enabled, model } = await resolveWebLlmConfig(input);
    if (!enabled) {
      throw new Error("WebLLM is disabled in settings.");
    }

    if (isOffscreenHost(input)) {
      return translateWithProviderRuntime(input, model);
    }

    return translateWithWebLlmRuntime(input, model);
  },
};

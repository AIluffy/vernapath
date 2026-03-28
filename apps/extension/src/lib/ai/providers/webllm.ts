import {
  ensureWebLlmInitialized,
  generateWithWebLlmRuntime,
  getWebLlmProviderState,
  translateWithWebLlmRuntime,
  unloadWebLlmRuntime,
} from "~/lib/ai/runtime/webllm-runtime";
import { setStoredAiProviderState } from "~/lib/ai/runtime/model-state";
import type {
  AiGenerateInput,
  AiGenerateResult,
  AiProvider,
  AiTranslateInput,
  AiTranslateResult,
} from "~/lib/ai/types";
import { getSettings } from "~/lib/storage/settings";

export const webLlmAiProvider: AiProvider = {
  id: "webllm",
  async isAvailable() {
    const state = await this.getStatus();
    return state.available;
  },
  async getStatus() {
    const settings = await getSettings();
    if (!settings.webllmEnabled) {
      const state = {
        id: "webllm",
        status: "unsupported",
        available: false,
        message: "WebLLM is disabled in settings.",
        modelId: settings.preferredWebllmModel,
        updatedAt: Date.now(),
      } as const;
      await setStoredAiProviderState(state);
      return state;
    }

    const state = await getWebLlmProviderState(settings.preferredWebllmModel);
    await setStoredAiProviderState(state);
    return state;
  },
  async ensureReady() {
    const settings = await getSettings();
    if (!settings.webllmEnabled) {
      throw new Error("WebLLM is disabled in settings.");
    }

    const state = await ensureWebLlmInitialized(settings.preferredWebllmModel);
    if (state.state !== "ready") {
      throw new Error(state.lastError ?? "WebLLM is not ready.");
    }
  },
  async unload() {
    const settings = await getSettings();
    await unloadWebLlmRuntime(settings.preferredWebllmModel);
  },
  async generate(input: AiGenerateInput): Promise<AiGenerateResult> {
    const settings = await getSettings();
    if (!settings.webllmEnabled) {
      throw new Error("WebLLM is disabled in settings.");
    }

    const model = input.model ?? settings.preferredWebllmModel;
    return generateWithWebLlmRuntime(input, model);
  },
  async translate(input: AiTranslateInput): Promise<AiTranslateResult> {
    const settings = await getSettings();
    if (!settings.webllmEnabled) {
      throw new Error("WebLLM is disabled in settings.");
    }

    const model = input.model ?? settings.preferredWebllmModel;
    return translateWithWebLlmRuntime(input, model);
  },
};

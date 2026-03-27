import {
  ensureWebLlmInitialized,
  generateWithWebLlmRuntime,
  getWebLlmProviderState,
  translateWithWebLlmRuntime,
} from "~/modules/ai/runtime/webllm-runtime";
import { setStoredAiProviderState } from "~/modules/ai/runtime/model-state";
import type {
  AiGenerateInput,
  AiGenerateResult,
  AiProvider,
  AiTranslateInput,
  AiTranslateResult,
} from "~/modules/ai/types";
import { getSettings } from "~/modules/storage/settings";

function resolvePreferredModel(model?: string): Promise<string> {
  if (model) {
    return Promise.resolve(model);
  }

  return getSettings().then((settings) => settings.preferredWebllmModel);
}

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
  async generate(input: AiGenerateInput): Promise<AiGenerateResult> {
    const model = await resolvePreferredModel(input.model);
    await this.ensureReady?.();
    return generateWithWebLlmRuntime(input, model);
  },
  async translate(input: AiTranslateInput): Promise<AiTranslateResult> {
    const model = await resolvePreferredModel(input.model);
    await this.ensureReady?.();
    return translateWithWebLlmRuntime(input, model);
  },
};

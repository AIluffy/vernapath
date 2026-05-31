import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import { generateText } from "ai";
import { normalizeBaseUrl, readJsonWithTimeout } from "../runtime/healthcheck";
import { setStoredAiProviderState } from "../runtime/model-state";
import { getLmStudioModelListUrl } from "./lmstudio-models";
import type {
  AiGenerateInput,
  AiGenerateResult,
  AiProvider,
  AiProviderExecutionContext,
  AiProviderState,
  AiTranslateInput,
  AiTranslateResult,
} from "~/lib/domains/ai/types";

export const DEFAULT_LM_STUDIO_BASE_URL = "http://localhost:1234/v1";

function normalizeConfiguredValue(value?: string): string | undefined {
  const normalizedValue = value?.trim();
  return normalizedValue ? normalizedValue : undefined;
}

async function getLmStudioProviderSettings() {
  const { getProviderSettingsEntry, getTranslationSettings } =
    await import("~/lib/domains/translation/settings-store");
  return getProviderSettingsEntry(await getTranslationSettings(), "lmstudio");
}

function createLmStudioMessages(input: AiGenerateInput) {
  return [
    ...(input.messages ?? []),
    ...(input.prompt ? [{ role: "user" as const, content: input.prompt }] : []),
  ];
}

function createSystemPrompt(input: AiGenerateInput): string | undefined {
  const responseFormat = input.generation?.responseFormat;
  const jsonInstruction =
    responseFormat?.type === "json_object" || input.structured
      ? [
          "Return a valid JSON object only.",
          responseFormat?.type === "json_object" && responseFormat.schemaName
            ? `Schema name: ${responseFormat.schemaName}.`
            : undefined,
        ]
          .filter(Boolean)
          .join(" ")
      : undefined;

  return [input.system, jsonInstruction].filter(Boolean).join("\n\n") || undefined;
}

async function resolveLmStudioConfig(
  overrides: AiProviderExecutionContext = {},
): Promise<{ baseUrl: string; modelId?: string }> {
  const providerSettings = await getLmStudioProviderSettings();

  return {
    baseUrl: normalizeBaseUrl(
      normalizeConfiguredValue(overrides.baseUrl) ??
        normalizeConfiguredValue(providerSettings.baseUrl),
      DEFAULT_LM_STUDIO_BASE_URL,
    ),
    modelId:
      normalizeConfiguredValue(overrides.model) ?? normalizeConfiguredValue(providerSettings.model),
  };
}

async function persistLmStudioState(state: AiProviderState): Promise<AiProviderState> {
  await setStoredAiProviderState(state);
  return state;
}

async function createStatus(input: AiProviderExecutionContext = {}): Promise<AiProviderState> {
  const { baseUrl, modelId } = await resolveLmStudioConfig(input);
  if (!modelId) {
    return persistLmStudioState({
      id: "lmstudio",
      status: "unavailable",
      available: false,
      message: `LM Studio requires a configured model before it can execute at ${baseUrl}.`,
      updatedAt: Date.now(),
    });
  }

  const available = Boolean(
    await readJsonWithTimeout(getLmStudioModelListUrl(baseUrl), { method: "GET" }, undefined, {
      reportErrors: false,
    }),
  );

  return persistLmStudioState({
    id: "lmstudio",
    status: available ? "ready" : "offline",
    available,
    message: available
      ? `LM Studio is ready to use ${modelId} via ${baseUrl}.`
      : `No reachable LM Studio server detected at ${baseUrl}.`,
    modelId,
    updatedAt: Date.now(),
  });
}

function createLmStudioModel(baseUrl: string, modelId: string) {
  const provider = createOpenAICompatible({
    name: "lmstudio",
    baseURL: baseUrl,
  });

  return provider.chatModel(modelId);
}

async function generateViaLmStudio(input: AiGenerateInput, modelId: string, baseUrl: string) {
  const requestedModel = input.model ?? modelId;
  const result = await generateText({
    model: createLmStudioModel(baseUrl, requestedModel),
    system: createSystemPrompt(input),
    messages: createLmStudioMessages(input),
    temperature: input.generation?.temperature,
    topP: input.generation?.topP,
    maxOutputTokens: input.generation?.maxTokens,
    stopSequences: input.generation?.stop,
  });

  return {
    text: result.text.trim(),
    model: result.response.modelId ?? requestedModel,
    raw: result.response,
  };
}

export const lmStudioAiProvider: AiProvider = {
  id: "lmstudio",
  async isAvailable() {
    const status = await createStatus();
    return status.available;
  },
  async getStatus(input) {
    return createStatus(input);
  },
  async ensureReady(input) {
    const status = await createStatus(input);
    if (!status.available) {
      throw new Error(status.message ?? "LM Studio is not ready.");
    }
  },
  async generate(input: AiGenerateInput): Promise<AiGenerateResult> {
    const { baseUrl, modelId } = await resolveLmStudioConfig(input);
    if (!modelId) {
      throw new Error(`LM Studio requires a configured model before it can execute at ${baseUrl}.`);
    }

    await this.ensureReady?.({
      baseUrl,
      model: modelId,
      transport: input.transport,
      currentHost: input.currentHost,
    });

    const result = await generateViaLmStudio(input, modelId, baseUrl);
    if (!result.text) {
      throw new Error("LM Studio request failed to return content.");
    }

    return {
      text: result.text,
      providerId: "lmstudio",
      model: result.model,
      raw: result.raw,
    };
  },
  async translate(input: AiTranslateInput): Promise<AiTranslateResult> {
    const result = await this.generate({
      system: "You translate text. Return only the translated text.",
      prompt: [
        `Target language: ${input.targetLang}`,
        input.sourceLang ? `Source language: ${input.sourceLang}` : undefined,
        input.text,
      ]
        .filter(Boolean)
        .join("\n"),
      model: input.model,
      baseUrl: input.baseUrl,
      headers: input.headers,
      transport: input.transport,
      currentHost: input.currentHost,
      timeoutMs: input.timeoutMs,
    });

    return {
      text: result.text,
      providerId: "lmstudio",
      model: result.model,
    };
  },
};

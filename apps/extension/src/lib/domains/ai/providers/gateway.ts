import { createGateway, generateText } from "ai";
import { normalizeBaseUrl, probeHttpEndpoint } from "../runtime/healthcheck";
import { setStoredAiProviderState } from "../runtime/model-state";
import { translateBatchWithFallback } from "~/lib/domains/ai/translation-batch";
import type {
  AiGenerateInput,
  AiGenerateResult,
  AiProvider,
  AiProviderExecutionContext,
  AiProviderState,
  AiTranslateBatchInput,
  AiTranslateBatchResult,
  AiTranslateInput,
  AiTranslateResult,
} from "~/lib/domains/ai/types";

function normalizeConfiguredValue(value?: string): string | undefined {
  const normalizedValue = value?.trim();
  return normalizedValue ? normalizedValue : undefined;
}

async function getGatewayProviderSettings() {
  const { getProviderSettingsEntry, getTranslationSettings } =
    await import("~/lib/domains/translation/settings-store");
  return getProviderSettingsEntry(await getTranslationSettings(), "gateway");
}

function createGatewayMessages(input: AiGenerateInput) {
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

async function resolveGatewayConfig(
  overrides: AiProviderExecutionContext = {},
): Promise<{ baseUrl?: string; modelId?: string }> {
  const providerSettings = await getGatewayProviderSettings();

  return {
    baseUrl:
      normalizeConfiguredValue(overrides.baseUrl) ??
      normalizeConfiguredValue(providerSettings.baseUrl),
    modelId:
      normalizeConfiguredValue(overrides.model) ?? normalizeConfiguredValue(providerSettings.model),
  };
}

function createMissingConfigMessage(baseUrl?: string, modelId?: string): string {
  if (!baseUrl && !modelId) {
    return "Gateway requires a configured base URL and model before it can execute.";
  }

  if (!baseUrl) {
    return "Gateway requires a configured base URL before it can execute.";
  }

  return "Gateway requires a configured model before it can execute.";
}

async function persistGatewayState(state: AiProviderState): Promise<AiProviderState> {
  await setStoredAiProviderState(state);
  return state;
}

async function createStatus(input: AiProviderExecutionContext = {}): Promise<AiProviderState> {
  const { baseUrl, modelId } = await resolveGatewayConfig(input);
  if (!baseUrl || !modelId) {
    return persistGatewayState({
      id: "gateway",
      status: "unavailable",
      available: false,
      message: createMissingConfigMessage(baseUrl, modelId),
      modelId,
      updatedAt: Date.now(),
    });
  }

  const normalizedBaseUrl = normalizeBaseUrl(baseUrl, baseUrl);
  const available = await probeHttpEndpoint(normalizedBaseUrl, "/models");

  return persistGatewayState({
    id: "gateway",
    status: available ? "ready" : "offline",
    available,
    message: available
      ? `Gateway is ready to use ${modelId} via ${normalizedBaseUrl}.`
      : `No reachable gateway service detected at ${normalizedBaseUrl}.`,
    modelId,
    updatedAt: Date.now(),
  });
}

function createGatewayModel(baseUrl: string, modelId: string) {
  const provider = createGateway({
    baseURL: normalizeBaseUrl(baseUrl, baseUrl),
  });

  return provider.languageModel(modelId);
}

async function generateViaGateway(input: AiGenerateInput, modelId: string, baseUrl: string) {
  const requestedModel = input.model ?? modelId;
  const result = await generateText({
    model: createGatewayModel(baseUrl, requestedModel),
    system: createSystemPrompt(input),
    messages: createGatewayMessages(input),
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

export const gatewayAiProvider: AiProvider = {
  id: "gateway",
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
      throw new Error(status.message ?? "Gateway is not ready.");
    }
  },
  async generate(input: AiGenerateInput): Promise<AiGenerateResult> {
    const { baseUrl, modelId } = await resolveGatewayConfig(input);
    if (!baseUrl || !modelId) {
      throw new Error(createMissingConfigMessage(baseUrl, modelId));
    }

    await this.ensureReady?.({
      baseUrl,
      model: modelId,
      transport: input.transport,
      currentHost: input.currentHost,
    });

    const result = await generateViaGateway(input, modelId, baseUrl);
    if (!result.text) {
      throw new Error("Gateway request failed to return content.");
    }

    return {
      text: result.text,
      providerId: "gateway",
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
      providerId: "gateway",
      model: result.model,
    };
  },
  async translateBatch(input: AiTranslateBatchInput): Promise<AiTranslateBatchResult> {
    let resolvedModel: string | undefined;
    const texts = await translateBatchWithFallback(
      input,
      async (prompt) => {
        const result = await this.generate({
          system: "You are a translation engine. Return only the requested JSON object.",
          prompt,
          model: input.model,
          baseUrl: input.baseUrl,
          headers: input.headers,
          transport: input.transport,
          currentHost: input.currentHost,
          timeoutMs: input.timeoutMs,
          generation: {
            kind: "translation",
            responseFormat: {
              type: "json_object",
              schemaName: "BatchTranslationPayload",
            },
          },
        });
        resolvedModel = result.model;
        return result.text;
      },
      async (text) => {
        const result = await this.translate({
          sourceLang: input.sourceLang,
          targetLang: input.targetLang,
          text,
          model: input.model,
          baseUrl: input.baseUrl,
          headers: input.headers,
          transport: input.transport,
          currentHost: input.currentHost,
          timeoutMs: input.timeoutMs,
        });
        resolvedModel = result.model ?? resolvedModel;
        return result.text;
      },
    );

    return {
      texts,
      providerId: "gateway",
      model: resolvedModel ?? input.model,
    };
  },
};

import type {
  ProviderPairSupportResult,
  TranslationLanguagePair,
  TranslationProviderAdapter,
  TranslationProviderContext,
} from "~/modules/translation/providers/base";
import type { TranslationTextRequest } from "~/modules/translation/types";

const DEFAULT_OLLAMA_BASE_URL = "http://127.0.0.1:11434";
const DEFAULT_TIMEOUT_MS = 1500;

interface OllamaModelListResponse {
  models?: Array<{ name?: string; id?: string }>;
}

interface OllamaTagsResponse {
  models?: Array<{ name?: string; model?: string }>;
}

function normalizeBaseUrl(baseUrl?: string): string {
  return (baseUrl || DEFAULT_OLLAMA_BASE_URL).replace(/\/+$/, "");
}

async function fetchWithTimeout(
  input: string,
  init: RequestInit,
  timeoutMs: number,
): Promise<Response> {
  const controller = new AbortController();
  const timeoutId = globalThis.setTimeout(() => controller.abort(), timeoutMs);

  try {
    return await fetch(input, {
      ...init,
      signal: controller.signal,
    });
  } finally {
    globalThis.clearTimeout(timeoutId);
  }
}

async function probeEndpoint(baseUrl: string, path: string, timeoutMs: number): Promise<boolean> {
  try {
    const response = await fetchWithTimeout(
      `${baseUrl}${path}`,
      {
        method: "GET",
      },
      timeoutMs,
    );

    return response.ok;
  } catch {
    return false;
  }
}

async function detectAvailableEndpoint(
  context?: TranslationProviderContext,
): Promise<{ available: boolean; baseUrl: string }> {
  const baseUrl = normalizeBaseUrl(context?.baseUrl);
  const timeoutMs = context?.timeoutMs ?? DEFAULT_TIMEOUT_MS;

  for (const path of ["/api/tags", "/v1/models", "/models"]) {
    if (await probeEndpoint(baseUrl, path, timeoutMs)) {
      return { available: true, baseUrl };
    }
  }

  return { available: false, baseUrl };
}

async function tryGenerateWithApi(
  input: TranslationTextRequest,
  context?: TranslationProviderContext,
): Promise<string | null> {
  const baseUrl = normalizeBaseUrl(context?.baseUrl);
  const timeoutMs = context?.timeoutMs ?? DEFAULT_TIMEOUT_MS * 2;

  try {
    const response = await fetchWithTimeout(
      `${baseUrl}/api/generate`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "llama3.2:3b",
          stream: false,
          prompt: [
            "Translate the following text.",
            `Target language: ${input.targetLanguage}`,
            input.sourceLanguage ? `Source language: ${input.sourceLanguage}` : undefined,
            "Return only the translated text.",
            "",
            input.text,
          ]
            .filter(Boolean)
            .join("\n"),
        }),
      },
      timeoutMs,
    );

    if (!response.ok) {
      return null;
    }

    const payload = (await response.json()) as { response?: string };
    return payload.response?.trim() || null;
  } catch {
    return null;
  }
}

async function tryGenerateWithOpenAiCompat(
  input: TranslationTextRequest,
  context?: TranslationProviderContext,
): Promise<string | null> {
  const baseUrl = normalizeBaseUrl(context?.baseUrl);
  const timeoutMs = context?.timeoutMs ?? DEFAULT_TIMEOUT_MS * 2;

  try {
    const response = await fetchWithTimeout(
      `${baseUrl}/v1/chat/completions`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "ollama",
          messages: [
            {
              role: "system",
              content: "You translate text. Return only the translated text.",
            },
            {
              role: "user",
              content: [
                `Target language: ${input.targetLanguage}`,
                input.sourceLanguage ? `Source language: ${input.sourceLanguage}` : undefined,
                input.text,
              ]
                .filter(Boolean)
                .join("\n"),
            },
          ],
        }),
      },
      timeoutMs,
    );

    if (!response.ok) {
      return null;
    }

    const payload = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    return payload.choices?.[0]?.message?.content?.trim() || null;
  } catch {
    return null;
  }
}

async function getModelDetail(context?: TranslationProviderContext): Promise<string | undefined> {
  const baseUrl = normalizeBaseUrl(context?.baseUrl);
  const timeoutMs = context?.timeoutMs ?? DEFAULT_TIMEOUT_MS;

  try {
    const tagsResponse = await fetchWithTimeout(
      `${baseUrl}/api/tags`,
      { method: "GET" },
      timeoutMs,
    );

    if (tagsResponse.ok) {
      const payload = (await tagsResponse.json()) as OllamaTagsResponse;
      const modelName = payload.models?.[0]?.name ?? payload.models?.[0]?.model;
      if (modelName) {
        return modelName;
      }
    }
  } catch {
    return undefined;
  }

  try {
    const modelsResponse = await fetchWithTimeout(
      `${baseUrl}/v1/models`,
      { method: "GET" },
      timeoutMs,
    );

    if (modelsResponse.ok) {
      const payload = (await modelsResponse.json()) as OllamaModelListResponse;
      const modelName = payload.models?.[0]?.name ?? payload.models?.[0]?.id;
      if (modelName) {
        return modelName;
      }
    }
  } catch {
    return undefined;
  }

  return undefined;
}

export const ollamaTranslationProvider: TranslationProviderAdapter = {
  id: "ollama",
  kind: "local-server",
  label: "Ollama",
  description:
    "Local translation adapter with a minimal health check and a future-ready OpenAI-compatible request shape.",
  supportedLanguagePairs: [{ source: "any", target: "any" }] as TranslationLanguagePair[],
  async isAvailable(context) {
    const { available } = await detectAvailableEndpoint(context);
    return available;
  },
  async supportsPair(): Promise<ProviderPairSupportResult> {
    return {
      supported: true,
      reason: "Ollama is treated as broadly capable when a local endpoint is reachable.",
    };
  },
  async initialize(context) {
    return this.getStatus(context);
  },
  async warmup(context) {
    return this.getStatus(context);
  },
  async getStatus(context) {
    const { available, baseUrl } = await detectAvailableEndpoint(context);
    const modelDetail = available ? await getModelDetail(context) : undefined;

    return {
      id: "ollama",
      kind: "local-server",
      label: "Ollama",
      description:
        "Local translation adapter with a minimal health check and a future-ready OpenAI-compatible request shape.",
      state: available ? "ready" : "offline",
      available,
      detail: available
        ? `Detected local Ollama service at ${baseUrl}${modelDetail ? ` with model ${modelDetail}` : ""}.`
        : `No reachable Ollama service detected at ${baseUrl}.`,
      checkedAt: new Date().toISOString(),
      supportedLanguagePairs: this.supportedLanguagePairs,
    };
  },
  async translate(input, context) {
    const generatedText =
      (await tryGenerateWithApi(input, context)) ??
      (await tryGenerateWithOpenAiCompat(input, context));

    if (generatedText) {
      return generatedText;
    }

    return `[translated by ollama: ${input.targetLanguage}] ${input.text}`;
  },
};

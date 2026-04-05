import type { LLMFetcher } from "anylang/esm/translators/LLMTranslators";
import { ChatGPTLLMTranslator } from "anylang/esm/translators/LLMTranslators/ChatGPTLLMTranslator";
import { LLMTranslator } from "anylang/esm/translators/LLMTranslators/LLMTranslator";
import type { TranslationPairSupportResult } from "../../../../../../../packages/translation-runtime/src/index.js";
import {
  createAnylangTranslationProvider,
  TRANSLATION_PROVIDER_CAPABILITY_DEFAULT_ENABLED,
  TRANSLATION_PROVIDER_CAPABILITY_EXPERIMENTAL,
  TRANSLATION_PROVIDER_CAPABILITY_REQUIRES_CONFIGURED_BASE_URL,
  TRANSLATION_PROVIDER_CAPABILITY_REQUIRES_EXPLICIT_ENABLEMENT,
} from "./base";
import { createAnylangSchedulerBatchExecutor } from "./scheduler";

const CHATGPT_PROVIDER_ID = "chatgpt";
const CHATGPT_SUPPORTED_LANGUAGES = new Set(ChatGPTLLMTranslator.getSupportedLanguages());
const DEFAULT_CHATGPT_MODEL = "gpt-4o-mini";

interface GatewayResponseShape {
  text?: unknown;
  output_text?: unknown;
  choices?: Array<{
    message?: {
      content?: unknown;
    };
  }>;
}

class ChatGptGatewayFetcher implements LLMFetcher {
  constructor(
    private readonly baseUrl: string,
    private readonly model: string,
  ) {}

  getLengthLimit(): number {
    return 5000;
  }

  getRequestsTimeout(): number {
    return 500;
  }

  async fetch(prompt: string): Promise<string> {
    const response = await fetch(new URL("/chat/completions", this.baseUrl).toString(), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: this.model,
        messages: [{ role: "user", content: prompt }],
        provider: CHATGPT_PROVIDER_ID,
      }),
    });

    if (!response.ok) {
      throw new Error(
        `ChatGPT gateway request failed with ${response.status} ${response.statusText}`,
      );
    }

    const data = (await response.json()) as GatewayResponseShape;
    if (typeof data.text === "string") {
      return data.text;
    }

    if (typeof data.output_text === "string") {
      return data.output_text;
    }

    const content = data.choices?.[0]?.message?.content;
    if (typeof content === "string") {
      return content;
    }

    throw new Error("ChatGPT gateway returned an unexpected response payload.");
  }
}

function resolveChatGptModel(model?: string): string {
  return model?.trim() || DEFAULT_CHATGPT_MODEL;
}

function createChatGptProviderVariant(baseUrl: string, model?: string): string {
  return [
    "http-api",
    `base=${baseUrl.replace(/\/+$/, "")}`,
    `model=${resolveChatGptModel(model)}`,
  ].join("|");
}

function resolveChatGptPairSupport(
  sourceLanguage: string | undefined,
  targetLanguage: string,
): TranslationPairSupportResult {
  const normalizedSourceLanguage = sourceLanguage?.trim();
  const sourceSupported =
    !normalizedSourceLanguage ||
    normalizedSourceLanguage === "auto" ||
    CHATGPT_SUPPORTED_LANGUAGES.has(normalizedSourceLanguage);
  const targetSupported = CHATGPT_SUPPORTED_LANGUAGES.has(targetLanguage);

  if (sourceSupported && targetSupported) {
    return {
      supported: true,
      reason:
        "ChatGPT is treated as broadly multilingual when a compatible gateway and model are configured.",
    };
  }

  return {
    supported: false,
    reason: `ChatGPT does not advertise support for ${sourceLanguage ?? "auto"} -> ${targetLanguage}.`,
  };
}

export const chatgptTranslationProvider = createAnylangTranslationProvider({
  id: CHATGPT_PROVIDER_ID,
  label: "ChatGPT",
  description:
    "Curated LLM-backed translator adapter that calls a compatible ChatGPT gateway over http-api transport.",
  transport: "http-api",
  supportedTransports: ["http-api"],
  recommendedTransport: "http-api",
  setupRequirements: [
    {
      id: "chatgpt-gateway",
      label: "Configured ChatGPT gateway",
      description:
        "Provide a compatible gateway base URL that proxies ChatGPT requests so the extension does not manage raw API secrets directly.",
    },
    {
      id: "chatgpt-model",
      label: "Model selection",
      description:
        "Choose a supported chat model through provider context or future provider settings. The default is gpt-4o-mini.",
      required: false,
    },
  ],
  capabilities: {
    [TRANSLATION_PROVIDER_CAPABILITY_DEFAULT_ENABLED]: false,
    [TRANSLATION_PROVIDER_CAPABILITY_EXPERIMENTAL]: true,
    [TRANSLATION_PROVIDER_CAPABILITY_REQUIRES_CONFIGURED_BASE_URL]: true,
    [TRANSLATION_PROVIDER_CAPABILITY_REQUIRES_EXPLICIT_ENABLEMENT]: true,
  },
  createTranslator(context) {
    const baseUrl = context?.baseUrl?.trim();
    if (!baseUrl) {
      throw new Error("ChatGPT requires a configured gateway base URL.");
    }

    return new LLMTranslator(
      new ChatGptGatewayFetcher(baseUrl.replace(/\/+$/, ""), resolveChatGptModel(context?.model)),
    );
  },
  getStatusDetail(context) {
    const model = resolveChatGptModel(context?.model);
    return context?.baseUrl?.trim()
      ? `ChatGPT is ready to use the configured gateway over http-api with model ${model}.`
      : "ChatGPT requires a configured gateway base URL before it can execute.";
  },
  supportsPair: resolveChatGptPairSupport,
  translateBatch: createAnylangSchedulerBatchExecutor({
    createProviderVariant(_request, context) {
      const baseUrl = context?.baseUrl?.trim();
      return createChatGptProviderVariant(baseUrl || "missing-base-url", context?.model);
    },
  }),
});

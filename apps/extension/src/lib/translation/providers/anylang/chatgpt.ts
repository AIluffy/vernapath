import type { TranslatorInstanceMembers } from "anylang/esm/translators/Translator";
import type { TranslationPairSupportResult } from "../../../../../../../packages/translation-runtime/src/index.js";
import { dispatchAiTranslate, dispatchAiTranslateBatch } from "~/lib/ai/dispatcher";
import type { TranslationProviderContext } from "~/lib/translation/providers/base";
import {
  createAnylangTranslationProvider,
  TRANSLATION_PROVIDER_CAPABILITY_DEFAULT_ENABLED,
  TRANSLATION_PROVIDER_CAPABILITY_EXPERIMENTAL,
  TRANSLATION_PROVIDER_CAPABILITY_REQUIRES_CONFIGURED_BASE_URL,
  TRANSLATION_PROVIDER_CAPABILITY_REQUIRES_EXPLICIT_ENABLEMENT,
} from "./base";

const CHATGPT_PROVIDER_ID = "chatgpt";
const CHATGPT_DISPATCH_PROVIDER_ID = "gateway";
const DEFAULT_CHATGPT_MODEL = "gpt-4o-mini";

function resolveChatGptModel(model?: string): string {
  return model?.trim() || DEFAULT_CHATGPT_MODEL;
}

function resolveChatGptTransport(context?: TranslationProviderContext): "http-api" {
  return context?.transport === "http-api" ? context.transport : "http-api";
}

function createChatGptExecutionContext(context?: TranslationProviderContext) {
  const baseUrl = context?.baseUrl;
  if (!baseUrl?.trim()) {
    throw new Error("ChatGPT requires a configured gateway base URL.");
  }

  return {
    baseUrl,
    model: context?.model ?? DEFAULT_CHATGPT_MODEL,
    transport: resolveChatGptTransport(context),
  };
}

function createChatGptBridgeTranslator(
  context?: TranslationProviderContext,
): TranslatorInstanceMembers {
  const executionContext = createChatGptExecutionContext(context);

  return {
    async translate(text, sourceLanguage, targetLanguage) {
      const result = await dispatchAiTranslate({
        providerId: CHATGPT_DISPATCH_PROVIDER_ID,
        sourceLang: sourceLanguage,
        targetLang: targetLanguage,
        text,
        baseUrl: executionContext.baseUrl,
        model: executionContext.model,
        transport: executionContext.transport,
      });

      return result.text;
    },
    async translateBatch(texts, sourceLanguage, targetLanguage) {
      const result = await dispatchAiTranslateBatch({
        providerId: CHATGPT_DISPATCH_PROVIDER_ID,
        sourceLang: sourceLanguage,
        targetLang: targetLanguage,
        texts,
        baseUrl: executionContext.baseUrl,
        model: executionContext.model,
        transport: executionContext.transport,
      });

      return result.texts;
    },
  } as TranslatorInstanceMembers;
}

function resolveChatGptPairSupport(
  sourceLanguage: string | undefined,
  targetLanguage: string,
): TranslationPairSupportResult {
  const targetSupported = Boolean(targetLanguage.trim());
  const sourceSupported = true;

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
    return createChatGptBridgeTranslator(context);
  },
  getStatusDetail(context) {
    const model = resolveChatGptModel(context?.model);
    return context?.baseUrl?.trim()
      ? `ChatGPT is ready to use the configured gateway over http-api with model ${model}.`
      : "ChatGPT requires a configured gateway base URL before it can execute.";
  },
  supportsPair: resolveChatGptPairSupport,
});

import type { TranslatorInstanceMembers } from "anylang/esm/translators/Translator";
import { dispatchAiTranslate, dispatchAiTranslateBatch } from "~/lib/domains/ai/dispatcher";
import type { TranslationProviderContext } from "~/lib/domains/translation/providers/base";
const CHATGPT_DISPATCH_PROVIDER_ID = "gateway";
export const DEFAULT_CHATGPT_ANYLANG_MODEL = "gpt-4o-mini";

function resolveChatGptModel(model?: string): string {
  return model?.trim() || DEFAULT_CHATGPT_ANYLANG_MODEL;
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
    model: context?.model ?? DEFAULT_CHATGPT_ANYLANG_MODEL,
    transport: resolveChatGptTransport(context),
  };
}

export function createChatGptAnylangBridgeTranslator(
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

export function getChatGptAnylangBridgeStatusDetail(context?: TranslationProviderContext): string {
  const model = resolveChatGptModel(context?.model);
  return context?.baseUrl?.trim()
    ? `ChatGPT anylang bridge is ready to use the configured gateway over http-api with model ${model}.`
    : "ChatGPT anylang bridge requires a configured gateway base URL before it can execute.";
}

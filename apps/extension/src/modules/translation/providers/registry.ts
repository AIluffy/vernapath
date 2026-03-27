import { mockTranslationProvider } from "~/modules/translation/providers/mock-translation";
import { ollamaTranslationProvider } from "~/modules/translation/providers/ollama";
import { wasmNmtTranslationProvider } from "~/modules/translation/providers/wasm-nmt";
import { webLlmTranslationProvider } from "~/modules/translation/providers/webllm";
import type {
  TranslationProviderAdapter,
  TranslationProviderContext,
  TranslationProviderId,
  TranslationProviderStatus,
} from "~/modules/translation/providers/base";

const providers = new Map<TranslationProviderId, TranslationProviderAdapter>();

export function registerTranslationProvider(provider: TranslationProviderAdapter): void {
  providers.set(provider.id, provider);
}

export function getRegisteredTranslationProviders(): TranslationProviderAdapter[] {
  return Array.from(providers.values());
}

export function getTranslationProviderById(
  id: TranslationProviderId,
): TranslationProviderAdapter | null {
  return providers.get(id) ?? null;
}

export async function getTranslationProviderStatuses(
  context?: TranslationProviderContext,
): Promise<TranslationProviderStatus[]> {
  return Promise.all(
    getRegisteredTranslationProviders().map((provider) => provider.getStatus(context)),
  );
}

export async function initializeTranslationProvider(
  id: TranslationProviderId,
  context?: TranslationProviderContext,
): Promise<TranslationProviderStatus | null> {
  const provider = getTranslationProviderById(id);
  if (!provider?.initialize) {
    return provider?.getStatus(context) ?? null;
  }

  return provider.initialize(context);
}

export async function warmupTranslationProvider(
  id: TranslationProviderId,
  context?: TranslationProviderContext,
): Promise<TranslationProviderStatus | null> {
  const provider = getTranslationProviderById(id);
  if (!provider?.warmup) {
    return provider?.getStatus(context) ?? null;
  }

  return provider.warmup(context);
}

registerTranslationProvider(mockTranslationProvider);
registerTranslationProvider(ollamaTranslationProvider);
registerTranslationProvider(wasmNmtTranslationProvider);
registerTranslationProvider(webLlmTranslationProvider);

import type {
  TranslationProvider,
  TranslationProviderId,
} from "./types.js";
import { createTranslationProviderMeta } from "./provider-meta.js";

export interface TranslationProviderRegistry {
  get(providerId: TranslationProviderId): TranslationProvider | undefined;
  has(providerId: TranslationProviderId): boolean;
  list(): TranslationProvider[];
  register(provider: TranslationProvider): TranslationProviderRegistry;
  registerMany(providers: Iterable<TranslationProvider>): TranslationProviderRegistry;
}

export function normalizeTranslationProviderId(
  providerId: string | undefined | null,
): TranslationProviderId | undefined {
  if (providerId == null) {
    return undefined;
  }

  const trimmed = providerId.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function normalizeTranslationProvider(provider: TranslationProvider): TranslationProvider {
  const normalizedId = normalizeTranslationProviderId(provider.id) ?? provider.id;

  return {
    ...provider,
    id: normalizedId,
    meta: createTranslationProviderMeta({
      ...provider.meta,
      id: normalizedId,
    }),
  };
}

export function createTranslationProviderRegistry(
  providers: Iterable<TranslationProvider> = [],
): TranslationProviderRegistry {
  const registry = new Map<TranslationProviderId, TranslationProvider>();

  const api: TranslationProviderRegistry = {
    get(providerId) {
      const normalizedProviderId = normalizeTranslationProviderId(providerId);
      if (!normalizedProviderId) {
        return undefined;
      }

      return registry.get(normalizedProviderId);
    },
    has(providerId) {
      return api.get(providerId) != null;
    },
    list() {
      return [...registry.values()];
    },
    register(provider) {
      const normalizedProvider = normalizeTranslationProvider(provider);
      registry.set(normalizedProvider.id, normalizedProvider);
      return api;
    },
    registerMany(nextProviders) {
      for (const provider of nextProviders) {
        api.register(provider);
      }

      return api;
    },
  };

  api.registerMany(providers);
  return api;
}

export function registerTranslationProvider(
  registry: TranslationProviderRegistry,
  provider: TranslationProvider,
): TranslationProviderRegistry {
  return registry.register(provider);
}

export function registerTranslationProviders(
  registry: TranslationProviderRegistry,
  providers: Iterable<TranslationProvider>,
): TranslationProviderRegistry {
  return registry.registerMany(providers);
}

export function getTranslationProviderById(
  registry: TranslationProviderRegistry,
  providerId: TranslationProviderId,
): TranslationProvider | undefined {
  return registry.get(providerId);
}

export function listTranslationProviders(
  registry: TranslationProviderRegistry,
): TranslationProvider[] {
  return registry.list();
}

export function listTranslationProviderIds(
  registry: TranslationProviderRegistry,
): TranslationProviderId[] {
  return registry.list().map((provider) => provider.id);
}

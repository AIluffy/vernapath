import type { AiCredentialStore, AiProviderCredentialEntry } from "~/lib/domains/ai/types";
import { STORAGE_KEYS } from "~/lib/platform/storage/keys";
import { storageLocalGet, storageLocalSet } from "~/lib/platform/storage/local";

const DEFAULT_CREDENTIAL_STORE: AiCredentialStore = {
  providers: {},
};

function normalizeHeaders(
  headers: Record<string, string> | undefined,
): Record<string, string> | undefined {
  if (!headers) {
    return undefined;
  }

  const normalized = Object.fromEntries(
    Object.entries(headers)
      .map(([key, value]) => [key.trim(), value.trim()])
      .filter(([key, value]) => Boolean(key) && Boolean(value)),
  );

  return Object.keys(normalized).length > 0 ? normalized : undefined;
}

function normalizeCredentialEntry(
  entry: AiProviderCredentialEntry | undefined,
): AiProviderCredentialEntry | undefined {
  if (!entry) {
    return undefined;
  }

  const apiKey = entry.apiKey?.trim();
  const headers = normalizeHeaders(entry.headers);
  if (!apiKey && !headers) {
    return undefined;
  }

  return {
    apiKey: apiKey || undefined,
    headers,
  };
}

function normalizeCredentialStore(
  store: Partial<AiCredentialStore> | undefined,
): AiCredentialStore {
  const providers = Object.fromEntries(
    Object.entries(store?.providers ?? {})
      .map(([providerId, entry]) => [providerId, normalizeCredentialEntry(entry)])
      .filter(([, entry]) => Boolean(entry)),
  );

  return {
    providers,
  };
}

export async function getAiCredentialStore(): Promise<AiCredentialStore> {
  const stored = await storageLocalGet<AiCredentialStore>(STORAGE_KEYS.aiCredentials);
  return normalizeCredentialStore(
    stored[STORAGE_KEYS.aiCredentials] as Partial<AiCredentialStore> | undefined,
  );
}

export async function updateAiCredentialStore(
  patch: Partial<AiCredentialStore>,
): Promise<AiCredentialStore> {
  const nextStore = normalizeCredentialStore({
    ...(await getAiCredentialStore()),
    ...patch,
  });

  await storageLocalSet({
    [STORAGE_KEYS.aiCredentials]: nextStore,
  });

  return nextStore;
}

export async function getAiProviderCredentials(
  providerId: string,
): Promise<AiProviderCredentialEntry | null> {
  return (await getAiCredentialStore()).providers[providerId] ?? null;
}

export async function setAiProviderCredentials(
  providerId: string,
  entry: AiProviderCredentialEntry,
): Promise<AiCredentialStore> {
  const store = await getAiCredentialStore();
  const normalized = normalizeCredentialEntry(entry);
  if (!normalized) {
    return clearAiProviderCredentials(providerId);
  }

  return updateAiCredentialStore({
    providers: {
      ...store.providers,
      [providerId]: normalized,
    },
  });
}

export async function clearAiProviderCredentials(providerId: string): Promise<AiCredentialStore> {
  const store = await getAiCredentialStore();
  const nextProviders = { ...store.providers };
  delete nextProviders[providerId];

  return updateAiCredentialStore({
    providers: nextProviders,
  });
}

export function getMaskedAiCredentialState(entry: AiProviderCredentialEntry | null): {
  hasApiKey: boolean;
  apiKeyMasked?: string;
  headerCount: number;
} {
  const apiKey = entry?.apiKey?.trim();
  if (!apiKey) {
    return {
      hasApiKey: false,
      headerCount: Object.keys(entry?.headers ?? {}).length,
    };
  }

  return {
    hasApiKey: true,
    apiKeyMasked:
      apiKey.length <= 8
        ? `${apiKey.slice(0, 2)}***`
        : `${apiKey.slice(0, 4)}***${apiKey.slice(-2)}`,
    headerCount: Object.keys(entry?.headers ?? {}).length,
  };
}

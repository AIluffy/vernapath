import type { AiCredentialStore, AiProviderCredentialEntry } from "~/lib/domains/ai/types";
import { STORAGE_KEYS } from "~/lib/platform/storage/keys";
import { storageLocalGet, storageLocalSet } from "~/lib/platform/storage/local";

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
  const oauth = normalizeOAuthCredential(entry.oauth);
  const authMode = normalizeAuthMode(entry.authMode, {
    hasApiKey: Boolean(apiKey),
    hasOAuth: Boolean(oauth),
  });
  if (!apiKey && !headers && !oauth) {
    return undefined;
  }

  return {
    apiKey: apiKey || undefined,
    headers,
    oauth,
    authMode,
  };
}

function normalizeOAuthCredential(
  oauth: AiProviderCredentialEntry["oauth"] | undefined,
): AiProviderCredentialEntry["oauth"] | undefined {
  const accessToken = oauth?.accessToken?.trim();
  if (!oauth || oauth.provider !== "openai" || !accessToken) {
    return undefined;
  }

  return {
    provider: "openai",
    accessToken,
    refreshToken: oauth.refreshToken?.trim() || undefined,
    expiresAt: oauth.expiresAt?.trim() || undefined,
    tokenType: oauth.tokenType === "Bearer" ? "Bearer" : undefined,
    scope: oauth.scope?.trim() || undefined,
    accountId: oauth.accountId?.trim() || undefined,
  };
}

function normalizeAuthMode(
  authMode: AiProviderCredentialEntry["authMode"] | undefined,
  credentialState: {
    hasApiKey: boolean;
    hasOAuth: boolean;
  },
): AiProviderCredentialEntry["authMode"] | undefined {
  if (authMode === "oauth" && credentialState.hasOAuth) {
    return "oauth";
  }

  if (authMode === "api-key" && credentialState.hasApiKey) {
    return "api-key";
  }

  if (credentialState.hasOAuth) {
    return "oauth";
  }

  return credentialState.hasApiKey ? "api-key" : undefined;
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
  hasOAuth: boolean;
  oauthProvider?: "openai";
  oauthExpiresAt?: string;
  authMode?: "api-key" | "oauth";
  headerCount: number;
} {
  const apiKey = entry?.apiKey?.trim();
  const hasOAuth = Boolean(entry?.oauth?.accessToken?.trim());
  const baseState = {
    hasOAuth,
    oauthProvider: hasOAuth ? entry?.oauth?.provider : undefined,
    oauthExpiresAt: entry?.oauth?.expiresAt,
    authMode: entry?.authMode,
    headerCount: Object.keys(entry?.headers ?? {}).length,
  };
  if (!apiKey) {
    return {
      hasApiKey: false,
      ...baseState,
    };
  }

  return {
    hasApiKey: true,
    apiKeyMasked:
      apiKey.length <= 8
        ? `${apiKey.slice(0, 2)}***`
        : `${apiKey.slice(0, 4)}***${apiKey.slice(-2)}`,
    ...baseState,
  };
}

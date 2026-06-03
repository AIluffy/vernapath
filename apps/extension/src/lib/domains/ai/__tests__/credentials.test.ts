import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => ({
  aiCredentialsGetValue: vi.fn(),
  aiCredentialsSetValue: vi.fn(),
}));

vi.mock("~/lib/platform/storage/items", () => ({
  STORAGE_ITEMS: {
    aiCredentials: {
      getValue: mocks.aiCredentialsGetValue,
      setValue: mocks.aiCredentialsSetValue,
    },
  },
}));

import {
  getAiCredentialStore,
  getMaskedAiCredentialState,
  setAiProviderCredentials,
} from "../credentials";

describe("AI credentials", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.aiCredentialsGetValue.mockResolvedValue(null);
    mocks.aiCredentialsSetValue.mockResolvedValue(undefined);
  });

  it("normalizes OAuth credentials while preserving existing API key fields", async () => {
    mocks.aiCredentialsGetValue.mockResolvedValue({
      providers: {
        openai: {
          apiKey: " sk-test ",
          oauth: {
            provider: "openai",
            accessToken: " access-token ",
            refreshToken: " refresh-token ",
            expiresAt: "2026-05-31T00:00:00.000Z",
            accountId: " account-id ",
          },
          authMode: "oauth",
        },
      },
    });

    const store = await getAiCredentialStore();

    expect(store.providers.openai).toEqual({
      apiKey: "sk-test",
      oauth: {
        provider: "openai",
        accessToken: "access-token",
        refreshToken: "refresh-token",
        expiresAt: "2026-05-31T00:00:00.000Z",
        tokenType: undefined,
        scope: undefined,
        accountId: "account-id",
      },
      authMode: "oauth",
      headers: undefined,
    });
  });

  it("falls back to API key auth mode when stored OAuth is removed", async () => {
    mocks.aiCredentialsGetValue.mockResolvedValue(null);

    await setAiProviderCredentials("openai", {
      apiKey: "sk-test",
      authMode: "oauth",
    });

    expect(mocks.aiCredentialsSetValue).toHaveBeenCalledWith({
      providers: {
        openai: {
          apiKey: "sk-test",
          headers: undefined,
          oauth: undefined,
          authMode: "api-key",
        },
      },
    });
  });

  it("masks API key and OAuth state independently", () => {
    expect(
      getMaskedAiCredentialState({
        apiKey: "sk-1234567890",
        oauth: {
          provider: "openai",
          accessToken: "access-token",
          expiresAt: "2026-05-31T00:00:00.000Z",
        },
        authMode: "oauth",
      }),
    ).toEqual({
      hasApiKey: true,
      apiKeyMasked: "sk-1***90",
      hasOAuth: true,
      oauthProvider: "openai",
      oauthExpiresAt: "2026-05-31T00:00:00.000Z",
      authMode: "oauth",
      headerCount: 0,
    });
  });
});

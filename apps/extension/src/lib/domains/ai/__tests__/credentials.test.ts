import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => ({
  storageLocalGet: vi.fn(),
  storageLocalSet: vi.fn(),
}));

vi.mock("~/lib/platform/storage/local", () => ({
  storageLocalGet: mocks.storageLocalGet,
  storageLocalSet: mocks.storageLocalSet,
}));

vi.mock("~/lib/platform/storage/keys", () => ({
  STORAGE_KEYS: {
    aiCredentials: "aiCredentials",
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
    mocks.storageLocalGet.mockResolvedValue({});
    mocks.storageLocalSet.mockResolvedValue(undefined);
  });

  it("normalizes OAuth credentials while preserving existing API key fields", async () => {
    mocks.storageLocalGet.mockResolvedValue({
      aiCredentials: {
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
    mocks.storageLocalGet.mockResolvedValue({});

    await setAiProviderCredentials("openai", {
      apiKey: "sk-test",
      authMode: "oauth",
    });

    expect(mocks.storageLocalSet).toHaveBeenCalledWith({
      aiCredentials: {
        providers: {
          openai: {
            apiKey: "sk-test",
            headers: undefined,
            oauth: undefined,
            authMode: "api-key",
          },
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

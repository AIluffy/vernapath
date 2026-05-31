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
  connectOpenAiOAuthWithPopup,
  createOpenAiOAuthPkcePair,
  extractOpenAiAccountId,
  getFreshOpenAiOAuthCredential,
  OPENAI_OAUTH_CLIENT_ID,
  requestOpenAiDeviceAuthorization,
  shouldUseOpenAiOAuthCredential,
} from "../openai-oauth";

function createJwt(payload: Record<string, unknown>): string {
  const encoded = btoa(JSON.stringify(payload))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
  return `header.${encoded}.signature`;
}

describe("OpenAI OAuth", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.unstubAllGlobals();
    mocks.storageLocalGet.mockResolvedValue({});
    mocks.storageLocalSet.mockResolvedValue(undefined);
  });

  it("creates a PKCE verifier and S256 challenge", async () => {
    const pkce = await createOpenAiOAuthPkcePair();

    expect(pkce.codeVerifier.length).toBeGreaterThanOrEqual(43);
    expect(pkce.codeChallenge.length).toBeGreaterThanOrEqual(43);
    expect(pkce.codeChallenge).not.toBe(pkce.codeVerifier);
  });

  it("extracts the ChatGPT account id from OpenAI JWT claims", () => {
    const token = createJwt({
      "https://api.openai.com/auth": {
        chatgpt_account_id: "account-123",
      },
    });

    expect(extractOpenAiAccountId(token)).toBe("account-123");
  });

  it("stores popup OAuth credentials and selects OAuth auth mode", async () => {
    const accessToken = createJwt({
      "https://api.openai.com/auth": {
        chatgpt_account_id: "account-123",
      },
    });
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              access_token: accessToken,
              refresh_token: "refresh-token",
              expires_in: 3600,
              token_type: "Bearer",
            }),
            { status: 200 },
          ),
      ),
    );
    vi.stubGlobal("browser", {
      identity: {
        getRedirectURL: () => "https://extension.example/oauth/openai",
        launchWebAuthFlow: vi.fn(async ({ url }: { url: string }) => {
          const authUrl = new URL(url);
          return `https://extension.example/oauth/openai?code=auth-code&state=${authUrl.searchParams.get(
            "state",
          )}`;
        }),
      },
    });

    await connectOpenAiOAuthWithPopup();

    const request = (fetch as unknown as ReturnType<typeof vi.fn>).mock.calls[0]?.[1];
    expect(String(request.body)).toContain(`client_id=${OPENAI_OAUTH_CLIENT_ID}`);
    expect(mocks.storageLocalSet).toHaveBeenCalledWith({
      aiCredentials: {
        providers: {
          openai: expect.objectContaining({
            oauth: expect.objectContaining({
              accessToken,
              refreshToken: "refresh-token",
              accountId: "account-123",
            }),
            authMode: "oauth",
          }),
        },
      },
    });
  });

  it("requests device authorization metadata for fallback sign-in", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              device_auth_id: "device-123",
              user_code: "ABCD-1234",
              interval: "1",
            }),
            { status: 200 },
          ),
      ),
    );

    await expect(requestOpenAiDeviceAuthorization()).resolves.toEqual(
      expect.objectContaining({
        verificationUrl: "https://auth.openai.com/codex/device",
        userCode: "ABCD-1234",
        deviceAuthId: "device-123",
        intervalSeconds: 1,
      }),
    );
  });

  it("refreshes expired OAuth credentials without clearing stored auth", async () => {
    const refreshedToken = createJwt({
      "https://api.openai.com/auth": {
        chatgpt_account_id: "account-refreshed",
      },
    });
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              access_token: refreshedToken,
              refresh_token: "refresh-token-next",
              expires_in: 3600,
            }),
            { status: 200 },
          ),
      ),
    );

    await expect(
      getFreshOpenAiOAuthCredential({
        provider: "openai",
        accessToken: "expired",
        refreshToken: "refresh-token",
        expiresAt: new Date(Date.now() - 1_000).toISOString(),
      }),
    ).resolves.toEqual(
      expect.objectContaining({
        accessToken: refreshedToken,
        refreshToken: "refresh-token-next",
        accountId: "account-refreshed",
      }),
    );
    expect(mocks.storageLocalSet).toHaveBeenCalledWith({
      aiCredentials: {
        providers: {
          openai: expect.objectContaining({
            oauth: expect.objectContaining({
              accessToken: refreshedToken,
            }),
            authMode: "oauth",
          }),
        },
      },
    });
  });

  it("uses OAuth only for OpenAI when OAuth is the selected auth mode", () => {
    expect(
      shouldUseOpenAiOAuthCredential("openai", {
        apiKey: "sk-test",
        oauth: {
          provider: "openai",
          accessToken: "access-token",
        },
        authMode: "oauth",
      }),
    ).toBe(true);
    expect(
      shouldUseOpenAiOAuthCredential("anthropic", {
        oauth: {
          provider: "openai",
          accessToken: "access-token",
        },
        authMode: "oauth",
      }),
    ).toBe(false);
  });
});

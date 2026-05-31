import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { generateWithOpenAiOAuthProvider } from "../openai-codex-responses";
import type { ResolvedAiExecutionConfig } from "../types";

vi.mock("~/lib/domains/ai/openai-oauth", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../openai-oauth")>();
  return {
    ...actual,
    getFreshOpenAiOAuthCredential: async (oauth: unknown) => oauth,
  };
});

function createConfig(): ResolvedAiExecutionConfig {
  return {
    providerId: "openai",
    providerLabel: "OpenAI",
    modelRef: "openai/gpt-4.1-mini",
    modelId: "gpt-4.1-mini",
    catalogSource: "models.dev",
    transport: "http-api",
    baseUrl: "https://chatgpt.com/backend-api",
    headers: {
      "x-custom": "kept",
    },
    auth: {
      type: "openai-oauth",
      accessToken: "access-token",
      refreshToken: "refresh-token",
      accountId: "account-123",
    },
  };
}

describe("OpenAI Codex Responses OAuth execution", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.unstubAllGlobals();
  });

  it("routes OAuth requests to the ChatGPT Codex backend with account headers", async () => {
    const fetchMock = vi.fn(
      async (_url: string, _init: RequestInit) =>
        new Response('data: {"type":"response.output_text.delta","delta":"Hello"}\n\n', {
          status: 200,
          headers: {
            "content-type": "text/event-stream",
          },
        }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await generateWithOpenAiOAuthProvider(createConfig(), {
      prompt: "Say hello",
      generation: {
        kind: "general",
        temperature: 0.2,
      },
    });

    expect(fetchMock).toHaveBeenCalledWith(
      "https://chatgpt.com/backend-api/codex/responses",
      expect.objectContaining({
        method: "POST",
        headers: expect.any(Headers),
      }),
    );
    const init = fetchMock.mock.calls[0]?.[1] as RequestInit | undefined;
    const headers = init?.headers as Headers;
    expect(headers.get("Authorization")).toBe("Bearer access-token");
    expect(headers.get("chatgpt-account-id")).toBe("account-123");
    expect(headers.get("OpenAI-Beta")).toBe("responses=experimental");
    expect(JSON.parse(String(init?.body))).toEqual(
      expect.objectContaining({
        model: "gpt-4.1-mini",
        input: "Say hello",
        stream: true,
        store: false,
      }),
    );
    expect(result.text).toBe("Hello");
  });

  it("fails fast when OAuth account id is unavailable", async () => {
    await expect(
      generateWithOpenAiOAuthProvider(
        {
          ...createConfig(),
          auth: {
            type: "openai-oauth",
            accessToken: "access-token-without-account-id",
          },
        },
        {
          prompt: "Say hello",
        },
      ),
    ).rejects.toThrow("OpenAI OAuth credential is missing");
  });
});

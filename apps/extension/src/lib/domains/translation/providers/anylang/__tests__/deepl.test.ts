import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const fetchMock = vi.fn<typeof fetch>();

vi.stubGlobal("fetch", fetchMock);

vi.mock("../fetcher", () => ({
  createAnylangFetcher: (options: {
    transport: "browser-direct" | "http-api";
    baseUrl?: string;
    resolveHttpApiRequest?: <T extends "json" | "text" | "arrayBuffer">(
      url: string,
      fetcherOptions: {
        method?: string;
        headers?: Record<string, string>;
        body?: BodyInit | null | undefined;
        responseType: T;
      },
      baseUrl: string,
    ) => {
      url: string;
      init?: RequestInit;
      responseType?: T;
    };
  }) => {
    return async <T extends "json" | "text" | "arrayBuffer">(
      url: string,
      fetcherOptions: {
        method?: string;
        headers?: Record<string, string>;
        body?: BodyInit | null | undefined;
        responseType: T;
      },
    ) => {
      const override =
        options.transport === "http-api" && options.resolveHttpApiRequest && options.baseUrl
          ? options.resolveHttpApiRequest(url, fetcherOptions, options.baseUrl)
          : undefined;
      const response = await fetch(override?.url ?? url, {
        method: fetcherOptions.method,
        headers: {
          ...fetcherOptions.headers,
          ...((override?.init?.headers as Record<string, string> | undefined) ?? {}),
        },
        body: override?.init?.body ?? fetcherOptions.body,
      });

      return {
        data:
          fetcherOptions.responseType === "text"
            ? await response.text()
            : fetcherOptions.responseType === "arrayBuffer"
              ? await response.arrayBuffer()
              : await response.json(),
        headers: new Map<string, string>(),
        ok: response.ok,
        status: response.status,
        statusText: response.statusText,
      };
    };
  },
}));

vi.mock("../scheduler", () => ({
  createAnylangSchedulerBatchExecutor:
    () =>
    async (
      translator: {
        translateBatch: (texts: string[], from: string, to: string) => Promise<string[]>;
      },
      request: { sourceLanguage?: string; targetLanguage: string; texts: string[] },
    ) =>
      translator.translateBatch(
        request.texts,
        request.sourceLanguage?.trim() || "auto",
        request.targetLanguage,
      ),
}));

vi.mock("../base", () => {
  return {
    TRANSLATION_PROVIDER_CAPABILITY_DEFAULT_ENABLED: "defaultEnabled",
    TRANSLATION_PROVIDER_CAPABILITY_REQUIRES_API_KEY: "requiresApiKey",
    TRANSLATION_PROVIDER_CAPABILITY_REQUIRES_EXPLICIT_ENABLEMENT: "requiresExplicitEnablement",
    createAnylangTranslationProvider: (input: {
      id: string;
      label: string;
      description: string;
      transport: string;
      supportedTransports?: string[];
      recommendedTransport?: string;
      capabilities?: Record<string, unknown>;
      createTranslator: (context?: Record<string, unknown>) => {
        translate: (
          text: string,
          sourceLanguage: string,
          targetLanguage: string,
        ) => Promise<string>;
        translateBatch: (
          texts: string[],
          sourceLanguage: string,
          targetLanguage: string,
        ) => Promise<string[]>;
      };
      getStatusDetail?: (context?: Record<string, unknown>) => string;
      supportsPair?: (sourceLanguage: string | undefined, targetLanguage: string) => unknown;
      translateBatch?: (
        translator: {
          translateBatch: (
            texts: string[],
            sourceLanguage: string,
            targetLanguage: string,
          ) => Promise<string[]>;
        },
        request: { sourceLanguage?: string; targetLanguage: string; texts: string[] },
        context?: Record<string, unknown>,
      ) => Promise<string[]>;
    }) => ({
      id: input.id,
      meta: {
        id: input.id,
        label: input.label,
        description: input.description,
        transport: input.transport,
        supportedTransports: input.supportedTransports,
        recommendedTransport: input.recommendedTransport,
        capabilities: input.capabilities,
      },
      async getStatus(context?: Record<string, unknown>) {
        return {
          id: input.id,
          label: input.label,
          description: input.description,
          transport: input.recommendedTransport ?? input.transport,
          state: "ready",
          available: true,
          detail: input.getStatusDetail?.(context) ?? `${input.label} ready.`,
          checkedAt: new Date().toISOString(),
        };
      },
      supportsPair: input.supportsPair,
      async translate(
        request: { sourceLanguage?: string; targetLanguage: string; text: string },
        context?: Record<string, unknown>,
      ) {
        const translator = input.createTranslator(context);
        return translator.translate(
          request.text,
          request.sourceLanguage?.trim() || "auto",
          request.targetLanguage,
        );
      },
      async translateBatch(
        request: { sourceLanguage?: string; targetLanguage: string; texts: string[] },
        context?: Record<string, unknown>,
      ) {
        const translator = input.createTranslator(context);
        return input.translateBatch
          ? input.translateBatch(translator, request, context)
          : translator.translateBatch(
              request.texts,
              request.sourceLanguage?.trim() || "auto",
              request.targetLanguage,
            );
      },
    }),
  };
});

import { deeplTranslationProvider } from "../deepl";

function createJsonResponse(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: {
      "content-type": "application/json",
    },
  });
}

describe("deeplTranslationProvider", () => {
  beforeEach(() => {
    fetchMock.mockReset();
  });

  it("reports missing credential details through status detail", async () => {
    await expect(deeplTranslationProvider.getStatus()).resolves.toMatchObject({
      detail: "DeepL requires a configured apiKeyRef before it can execute.",
    });

    await expect(
      deeplTranslationProvider.getStatus({
        apiKeyRef: "deepl-key:fx",
      }),
    ).resolves.toMatchObject({
      detail: "DeepL is ready to use http-api transport via https://api-free.deepl.com.",
    });

    await expect(
      deeplTranslationProvider.getStatus({
        apiKeyRef: "deepl-key",
        baseUrl: "https://deepl-gateway.example/v2",
      }),
    ).resolves.toMatchObject({
      detail: "DeepL is ready to use http-api transport via https://deepl-gateway.example/v2.",
    });
  });

  it("translates a single text using the configured base URL", async () => {
    fetchMock.mockResolvedValueOnce(
      createJsonResponse({
        translations: [{ text: "bonjour" }],
      }),
    );

    await expect(
      deeplTranslationProvider.translate(
        {
          sourceLanguage: "en",
          targetLanguage: "fr",
          text: "hello",
        },
        {
          apiKeyRef: "deepl-key",
          baseUrl: "https://deepl-gateway.example",
        },
      ),
    ).resolves.toBe("bonjour");

    expect(fetchMock).toHaveBeenCalledWith(
      "https://deepl-gateway.example/v2/translate",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({
          Authorization: "DeepL-Auth-Key deepl-key",
          "Content-Type": "application/x-www-form-urlencoded",
        }),
      }),
    );
  });

  it("translates batches through the same curated provider", async () => {
    fetchMock.mockResolvedValueOnce(
      createJsonResponse({
        translations: [{ text: "erste" }, { text: "zweite" }],
      }),
    );

    await expect(
      deeplTranslationProvider.translateBatch!(
        {
          sourceLanguage: "en",
          targetLanguage: "de",
          texts: ["one", "two"],
        },
        {
          apiKeyRef: "deepl-key:fx",
        },
      ),
    ).resolves.toEqual(["erste", "zweite"]);

    expect(fetchMock).toHaveBeenCalledWith(
      "https://api-free.deepl.com/v2/translate",
      expect.any(Object),
    );
  });
});

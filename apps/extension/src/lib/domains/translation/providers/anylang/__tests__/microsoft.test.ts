import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const fetchMock = vi.fn<typeof fetch>();

vi.stubGlobal("fetch", fetchMock);

vi.mock("../fetcher", () => ({
  createAnylangFetcher: (options: {
    transport: "browser-direct" | "http-api";
    baseUrl?: string;
    headers?: Record<string, string>;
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
        method: override?.init?.method ?? fetcherOptions.method,
        headers: {
          ...options.headers,
          ...fetcherOptions.headers,
          ...(override?.init?.headers as Record<string, string> | undefined),
        },
        body:
          override && "body" in (override.init ?? {}) ? override.init?.body : fetcherOptions.body,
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
    TRANSLATION_PROVIDER_CAPABILITY_REQUIRES_REGION: "requiresRegion",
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

import { microsoftTranslationProvider } from "../microsoft";

function createJsonResponse(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: {
      "content-type": "application/json",
    },
  });
}

describe("microsoftTranslationProvider", () => {
  beforeEach(() => {
    fetchMock.mockReset();
  });

  it("reports missing configuration in status detail until apiKeyRef and region are provided", async () => {
    await expect(microsoftTranslationProvider.getStatus()).resolves.toMatchObject({
      state: "ready",
      available: true,
      detail: "Microsoft Translator requires a configured apiKeyRef before it can execute.",
    });

    await expect(
      microsoftTranslationProvider.getStatus({
        apiKeyRef: "azure-key",
      }),
    ).resolves.toMatchObject({
      detail: "Microsoft Translator requires a configured region before it can execute.",
    });

    await expect(
      microsoftTranslationProvider.getStatus({
        apiKeyRef: "azure-key",
        region: "eastus",
      }),
    ).resolves.toMatchObject({
      detail: "Microsoft Translator is ready to use http-api transport for region eastus.",
    });
  });

  it("translates a single text through the curated Microsoft endpoint flow", async () => {
    fetchMock
      .mockResolvedValueOnce(
        new Response("issued-token", {
          status: 200,
          headers: {
            "content-type": "text/plain",
          },
        }),
      )
      .mockResolvedValueOnce(
        createJsonResponse([
          {
            translations: [{ text: "bonjour" }],
          },
        ]),
      );

    await expect(
      microsoftTranslationProvider.translate(
        {
          sourceLanguage: "en",
          targetLanguage: "fr",
          text: "hello",
        },
        {
          apiKeyRef: "azure-key",
          region: "eastus",
        },
      ),
    ).resolves.toBe("bonjour");

    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      "https://api.cognitive.microsofttranslator.com/sts/v1.0/issueToken",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({
          "Ocp-Apim-Subscription-Key": "azure-key",
          "Ocp-Apim-Subscription-Region": "eastus",
        }),
      }),
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      "https://api.cognitive.microsofttranslator.com/translate?from=en-GB&to=fr-CA&api-version=3.0&includeSentenceLength=true",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({
          authorization: "Bearer issued-token",
          "Ocp-Apim-Subscription-Region": "eastus",
        }),
      }),
    );
  });

  it("translates batches and preserves returned order", async () => {
    fetchMock
      .mockResolvedValueOnce(
        new Response("issued-token", {
          status: 200,
          headers: {
            "content-type": "text/plain",
          },
        }),
      )
      .mockResolvedValueOnce(
        createJsonResponse([
          {
            translations: [{ text: "eins" }],
          },
          {
            translations: [{ text: "zwei" }],
          },
        ]),
      );

    await expect(
      microsoftTranslationProvider.translateBatch!(
        {
          sourceLanguage: "en",
          targetLanguage: "de",
          texts: ["one", "two"],
        },
        {
          apiKeyRef: "azure-key",
          region: "westeurope",
        },
      ),
    ).resolves.toEqual(["eins", "zwei"]);
  });
});

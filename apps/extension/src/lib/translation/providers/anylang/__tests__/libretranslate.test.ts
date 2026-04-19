import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const fetchMock = vi.fn<typeof fetch>();

vi.stubGlobal("fetch", fetchMock);

vi.mock("../fetcher", () => ({
  createAnylangFetcher: (options: {
    transport: "browser-direct" | "http-api";
    baseUrl?: string;
    headers?: Record<string, string>;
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
      const requestUrl =
        options.transport === "http-api" && options.baseUrl
          ? new URL(url, options.baseUrl).toString()
          : url;
      const response = await fetch(requestUrl, {
        method: fetcherOptions.method,
        headers: {
          ...options.headers,
          ...fetcherOptions.headers,
        },
        body: fetcherOptions.body,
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
    TRANSLATION_PROVIDER_CAPABILITY_REQUIRES_EXPLICIT_ENABLEMENT: "requiresExplicitEnablement",
    TRANSLATION_PROVIDER_CAPABILITY_USE_HTTP_API_WITH_BASE_URL: "useHttpApiWithBaseUrl",
    hasConfiguredBaseUrl: (context?: { baseUrl?: string }) => Boolean(context?.baseUrl?.trim()),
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

import { libretranslateTranslationProvider } from "../libretranslate";

function createJsonResponse(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: {
      "content-type": "application/json",
    },
  });
}

describe("libretranslateTranslationProvider", () => {
  beforeEach(() => {
    fetchMock.mockReset();
  });

  it("reports the correct status detail for browser-direct and configured endpoint modes", async () => {
    await expect(libretranslateTranslationProvider.getStatus()).resolves.toMatchObject({
      detail:
        "LibreTranslate is ready for browser-direct transport when the chosen instance allows CORS/CSP access.",
    });

    await expect(
      libretranslateTranslationProvider.getStatus({
        baseUrl: "https://libre.example",
      }),
    ).resolves.toMatchObject({
      detail: "LibreTranslate is ready to use the configured endpoint through http-api transport.",
    });
  });

  it("translates a single text with a configured endpoint", async () => {
    fetchMock.mockResolvedValueOnce(
      createJsonResponse({
        translatedText: "bonjour",
      }),
    );

    await expect(
      libretranslateTranslationProvider.translate(
        {
          sourceLanguage: "en",
          targetLanguage: "fr",
          text: "hello",
        },
        {
          baseUrl: "https://libre.example",
        },
      ),
    ).resolves.toBe("bonjour");

    expect(fetchMock).toHaveBeenCalledWith(
      "https://libre.example/translate",
      expect.objectContaining({
        method: "POST",
      }),
    );
  });

  it("continues to support batch translation", async () => {
    fetchMock
      .mockResolvedValueOnce(
        createJsonResponse({
          translatedText: "eins",
        }),
      )
      .mockResolvedValueOnce(
        createJsonResponse({
          translatedText: "zwei",
        }),
      );

    await expect(
      libretranslateTranslationProvider.translateBatch!(
        {
          sourceLanguage: "en",
          targetLanguage: "de",
          texts: ["one", "two"],
        },
        {
          baseUrl: "https://libre.example",
        },
      ),
    ).resolves.toEqual(["eins", "zwei"]);
  });
});

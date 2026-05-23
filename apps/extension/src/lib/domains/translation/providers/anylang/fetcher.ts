import type {
  Fetcher,
  FetcherOptions,
  FetcherRequestType,
  FetcherResponseDataByTypeMap,
  FetcherResponse,
} from "anylang/esm/utils/fetcher/types";
import type { TranslationTransport } from "~/lib/domains/translation-runtime";

interface HttpApiRequestOverride<T extends FetcherRequestType> {
  url: string;
  init?: RequestInit;
  responseType?: T;
}

interface CreateAnylangFetcherOptions {
  transport: Extract<TranslationTransport, "browser-direct" | "http-api">;
  baseUrl?: string;
  headers?: Record<string, string>;
  resolveHttpApiRequest?: <T extends FetcherRequestType>(
    url: string,
    options: FetcherOptions<T>,
    baseUrl: string,
  ) => HttpApiRequestOverride<T>;
}

type ResponseBodyReaders = {
  [T in FetcherRequestType]: (response: Response) => Promise<FetcherResponseDataByTypeMap[T]>;
};

const RESPONSE_BODY_READERS: ResponseBodyReaders = {
  arrayBuffer: (response) => response.arrayBuffer(),
  json: (response) => response.json(),
  text: (response) => response.text(),
};

function readResponseBody<T extends FetcherRequestType>(
  response: Response,
  responseType: T,
): Promise<FetcherResponseDataByTypeMap[T]> {
  return RESPONSE_BODY_READERS[responseType](response) as Promise<FetcherResponseDataByTypeMap[T]>;
}

function normalizeHeaders(headers: Headers): Map<string, string> {
  return new Map(Array.from(headers.entries()));
}

export function createAnylangFetcher(options: CreateAnylangFetcherOptions): Fetcher {
  return async function anylangFetcher<T extends FetcherRequestType>(
    url: string,
    fetcherOptions: FetcherOptions<T>,
  ): Promise<FetcherResponse<FetcherResponseDataByTypeMap[T]>> {
    const mergedHeaders = {
      ...options.headers,
      ...fetcherOptions.headers,
    };

    let requestUrl = url;
    let requestInit: RequestInit = {
      method: fetcherOptions.method ?? "GET",
      headers: mergedHeaders,
      body: fetcherOptions.body as BodyInit | null | undefined,
      referrer: fetcherOptions.referrer,
      signal: fetcherOptions.signal ?? undefined,
    };

    if (options.transport === "http-api") {
      const baseUrl = options.baseUrl?.trim();
      if (!baseUrl) {
        throw new Error("Anylang fetcher requires configured http-api base URL.");
      }

      const override = options.resolveHttpApiRequest?.(url, fetcherOptions, baseUrl);
      if (override) {
        requestUrl = override.url;
        requestInit = {
          ...requestInit,
          ...override.init,
          headers: {
            ...mergedHeaders,
            ...(override.init?.headers as Record<string, string> | undefined),
          },
        };
      } else {
        requestUrl = new URL(url, baseUrl).toString();
      }
    }

    const response = await fetch(requestUrl, requestInit);
    const data = await readResponseBody(response, fetcherOptions.responseType);

    return {
      headers: normalizeHeaders(response.headers),
      ok: response.ok,
      status: response.status,
      statusText: response.statusText,
      data,
    };
  };
}

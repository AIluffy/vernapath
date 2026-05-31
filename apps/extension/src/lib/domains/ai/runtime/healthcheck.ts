import { DEFAULT_AI_REQUEST_TIMEOUT_MS } from "./constants";
import { reportSuppressedError } from "~/lib/support/shared/errors";

interface HealthcheckOptions {
  reportErrors?: boolean;
}

export function normalizeBaseUrl(baseUrl?: string, fallback = "http://localhost:11434"): string {
  return (baseUrl || fallback).replace(/\/+$/, "");
}

export async function fetchWithTimeout(
  input: string,
  init: RequestInit,
  timeoutMs = DEFAULT_AI_REQUEST_TIMEOUT_MS,
): Promise<Response> {
  const controller = new AbortController();
  const timeoutId = globalThis.setTimeout(() => controller.abort(), timeoutMs);

  try {
    return await fetch(input, {
      ...init,
      signal: controller.signal,
    });
  } finally {
    globalThis.clearTimeout(timeoutId);
  }
}

export async function probeHttpEndpoint(
  baseUrl: string,
  path: string,
  timeoutMs = DEFAULT_AI_REQUEST_TIMEOUT_MS,
  options: HealthcheckOptions = {},
): Promise<boolean> {
  try {
    const response = await fetchWithTimeout(
      `${baseUrl}${path}`,
      {
        method: "GET",
      },
      timeoutMs,
    );

    return response.ok;
  } catch (error: unknown) {
    if (options.reportErrors !== false) {
      reportSuppressedError("ai-healthcheck", "HTTP endpoint probe failed.", error, {
        input: `${baseUrl}${path}`,
      });
    }
    return false;
  }
}

export async function readJsonWithTimeout<T>(
  input: string,
  init: RequestInit,
  timeoutMs = DEFAULT_AI_REQUEST_TIMEOUT_MS,
  options: HealthcheckOptions = {},
): Promise<T | null> {
  try {
    const response = await fetchWithTimeout(input, init, timeoutMs);
    if (!response.ok) {
      return null;
    }

    return (await response.json()) as T;
  } catch (error: unknown) {
    if (options.reportErrors !== false) {
      reportSuppressedError("ai-healthcheck", "Failed to read JSON endpoint.", error, { input });
    }
    return null;
  }
}

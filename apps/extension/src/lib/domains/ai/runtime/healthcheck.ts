const DEFAULT_TIMEOUT_MS = 1_500;

export function normalizeBaseUrl(baseUrl?: string, fallback = "http://127.0.0.1:11434"): string {
  return (baseUrl || fallback).replace(/\/+$/, "");
}

export async function fetchWithTimeout(
  input: string,
  init: RequestInit,
  timeoutMs = DEFAULT_TIMEOUT_MS,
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
  timeoutMs = DEFAULT_TIMEOUT_MS,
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
  } catch {
    return false;
  }
}

export async function readJsonWithTimeout<T>(
  input: string,
  init: RequestInit,
  timeoutMs = DEFAULT_TIMEOUT_MS,
): Promise<T | null> {
  try {
    const response = await fetchWithTimeout(input, init, timeoutMs);
    if (!response.ok) {
      return null;
    }

    return (await response.json()) as T;
  } catch {
    return null;
  }
}

import { DEFAULT_OLLAMA_BASE_URL } from "~/lib/domains/ai/providers/ollama";
import { reportSuppressedError } from "~/lib/support/shared/errors";

export function parseOllamaBaseUrl(baseUrl: string): { baseUrl: string; port: string } {
  try {
    const url = new URL(baseUrl);
    return {
      baseUrl: `${url.protocol}//${url.hostname}`,
      port: url.port || (url.protocol === "https:" ? "443" : "80"),
    };
  } catch (error: unknown) {
    reportSuppressedError("app-settings-parsers", "Failed to parse Ollama base URL.", error, {
      baseUrl,
    });
    return {
      baseUrl: DEFAULT_OLLAMA_BASE_URL,
      port: "11434",
    };
  }
}

export function dedupeStrings(values: readonly string[]): string[] {
  return values.filter(
    (value, index, collection) => Boolean(value) && collection.indexOf(value) === index,
  );
}

export function parseDelimitedProviderIds(value: string): string[] {
  return dedupeStrings(
    value
      .split(",")
      .map((part) => part.trim())
      .filter(Boolean),
  );
}

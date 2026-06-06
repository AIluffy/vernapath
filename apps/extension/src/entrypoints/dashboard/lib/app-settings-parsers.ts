import { DEFAULT_OLLAMA_BASE_URL } from "~/lib/domains/ai/providers/ollama";
import { reportSuppressedError } from "~/lib/support/shared/errors";
import type { RuntimeMode } from "~/lib/platform/runtime/mode-manager";
import type { StartupMode } from "~/lib/domains/settings/store";
import {
  normalizeRegisteredTranslationProviderId,
  type TranslationProviderId,
} from "~/lib/domains/translation/providers/registry";
import { START_BEHAVIOR_OPTIONS } from "./app-settings-types";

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

export function buildOllamaBaseUrl(baseUrl: string, port: string): string {
  const trimmedBase = baseUrl.trim() || "http://127.0.0.1";
  const trimmedPort = port.trim();
  try {
    const url = new URL(trimmedBase.includes("://") ? trimmedBase : `http://${trimmedBase}`);
    if (trimmedPort) {
      url.port = trimmedPort;
    }
    return url.toString().replace(/\/$/, "");
  } catch (error: unknown) {
    reportSuppressedError("app-settings-parsers", "Failed to build Ollama base URL.", error, {
      baseUrl,
      port,
    });
    return DEFAULT_OLLAMA_BASE_URL;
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

export function parseProviderPriorityOrderInput(value: string): TranslationProviderId[] {
  return value
    .split(",")
    .map((part) => normalizeRegisteredTranslationProviderId(part.trim()))
    .filter((providerId): providerId is TranslationProviderId => Boolean(providerId));
}

export function getStartBehaviorLabel(startupMode: StartupMode): string {
  return (
    START_BEHAVIOR_OPTIONS.find((option) => option.value === startupMode)?.label ?? startupMode
  );
}

export function getRuntimeModeLabel(runtimeMode: RuntimeMode): string {
  return runtimeMode;
}

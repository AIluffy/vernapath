import type {
  AiProviderStateClearCommand,
  AiProviderStateUpsertCommand,
  ExtensionResponse,
  StorageGetKeys,
  StorageItems,
  StorageLocalProxyMessage,
  StorageLocalProxyPayload,
  StorageLocalProxyResponse,
  StorageRemoveKeys,
} from "~/lib/platform/messaging/protocol";
import type { DetectionProbeResult, SiteLanguageCapability } from "~/lib/domains/language/types";
import type { RecipeCacheOptions, SiteRecipeSource } from "~/lib/domains/language/recipe-types";
import type { TabRuntimeSessionState } from "~/lib/platform/runtime/session-state";
import type { ExtensionState } from "~/lib/platform/storage/state";
import { storage } from "wxt/utils/storage";
import { createLocalStorageItemKey } from "~/lib/platform/storage/keys";

interface ChromeRuntimeApi {
  lastError?: {
    message?: string;
  };
  sendMessage?(
    message: StorageLocalProxyMessage,
    callback?: (response?: ExtensionResponse) => void,
  ): void;
}

interface ChromeApi {
  runtime?: ChromeRuntimeApi;
  storage?: {
    local?: unknown;
  };
}

type BrowserRuntimeGlobal = typeof globalThis & {
  browser?: Pick<typeof browser, "runtime" | "storage">;
};

function getChromeApi(): ChromeApi | undefined {
  return (globalThis as typeof globalThis & { chrome?: ChromeApi }).chrome;
}

function cloneStorageProxyValue<T>(value: T, label: string): T {
  if (typeof structuredClone !== "function") {
    return value;
  }

  try {
    return structuredClone(value) as T;
  } catch (error: unknown) {
    const cloneError = new Error(`Storage proxy ${label} must be structured-cloneable.`);
    (cloneError as Error & { cause?: unknown }).cause = error;
    throw cloneError;
  }
}

export function shouldProxySharedStateMutation(): boolean {
  const browserApi = (globalThis as BrowserRuntimeGlobal).browser;
  return (
    typeof document !== "undefined" &&
    (Boolean(browserApi?.runtime?.sendMessage) || Boolean(getChromeApi()?.runtime?.sendMessage))
  );
}

function hasDirectLocalStorage(): boolean {
  const browserApi = (globalThis as BrowserRuntimeGlobal).browser;
  return Boolean(browserApi?.storage?.local || getChromeApi()?.storage?.local);
}

async function sendStorageProxyMessage(
  message: StorageLocalProxyMessage,
): Promise<StorageLocalProxyResponse> {
  const cloneableMessage = cloneStorageProxyValue(message, "message");
  const browserApi = (globalThis as typeof globalThis & { browser?: typeof browser }).browser;
  if (browserApi?.runtime?.sendMessage) {
    const response = (await browserApi.runtime.sendMessage(cloneableMessage)) as ExtensionResponse;
    if (!response.ok) {
      throw new Error(response.error);
    }
    return cloneStorageProxyValue(response, "response") as StorageLocalProxyResponse;
  }

  const chromeApi = getChromeApi();
  if (!chromeApi?.runtime?.sendMessage) {
    throw new Error("Extension runtime messaging is unavailable in this context.");
  }

  return new Promise((resolve, reject) => {
    chromeApi.runtime?.sendMessage?.(cloneableMessage, (response) => {
      const runtimeError = chromeApi.runtime?.lastError?.message;
      if (runtimeError) {
        reject(new Error(runtimeError));
        return;
      }

      if (!response) {
        reject(new Error("Storage proxy did not return a response."));
        return;
      }

      if (!response.ok) {
        reject(new Error(response.error));
        return;
      }

      resolve(cloneStorageProxyValue(response, "response") as StorageLocalProxyResponse);
    });
  });
}

async function sendStorageCommand<T = unknown>(payload: StorageLocalProxyPayload): Promise<T> {
  const response = await sendStorageProxyMessage({
    type: "storage.local.proxy",
    payload,
  });

  return response.data as T;
}

export async function storageLocalGet<T = unknown>(
  keys?: StorageGetKeys,
): Promise<Record<string, T | undefined>> {
  if (!hasDirectLocalStorage()) {
    const response = await sendStorageProxyMessage({
      type: "storage.local.proxy",
      payload: {
        operation: "get",
        keys: keys ?? null,
      },
    });
    return response.data as Record<string, T | undefined>;
  }

  if (keys == null) {
    return (await storage.snapshot("local")) as Record<string, T | undefined>;
  }

  if (typeof keys === "string") {
    const value = await storage.getItem<T>(createLocalStorageItemKey(keys));
    return value == null ? {} : { [keys]: value };
  }

  const defaultValues = Array.isArray(keys) ? null : keys;
  const storageKeys = Array.isArray(keys) ? keys : Object.keys(keys);
  const values = await storage.getItems(storageKeys.map((key) => createLocalStorageItemKey(key)));

  return Object.fromEntries(
    values
      .map(({ key, value }) => {
        const rawKey = key.slice("local:".length);
        return [rawKey, value ?? defaultValues?.[rawKey]] as const;
      })
      .filter(([, value]) => value !== undefined && value !== null),
  ) as Record<string, T | undefined>;
}

export async function storageLocalSet(items: StorageItems): Promise<void> {
  if (!hasDirectLocalStorage()) {
    await sendStorageCommand({
      operation: "set",
      items,
    });
    return;
  }

  const entries = Object.entries(items);
  const valuesToSet = entries
    .filter(([, value]) => value !== undefined && value !== null)
    .map(([key, value]) => ({
      key: createLocalStorageItemKey(key),
      value,
    }));
  const keysToRemove = entries
    .filter(([, value]) => value === undefined || value === null)
    .map(([key]) => createLocalStorageItemKey(key));

  if (valuesToSet.length > 0) {
    await storage.setItems(valuesToSet);
  }

  if (keysToRemove.length > 0) {
    await storage.removeItems(keysToRemove);
  }
}

export async function storageLocalRemove(keys: StorageRemoveKeys): Promise<void> {
  if (!hasDirectLocalStorage()) {
    await sendStorageCommand({
      operation: "remove",
      keys,
    });
    return;
  }

  if (Array.isArray(keys)) {
    await storage.removeItems(keys.map((key) => createLocalStorageItemKey(key)));
    return;
  }

  await storage.removeItem(createLocalStorageItemKey(keys));
}

export async function updateExtensionStateViaProxy(
  patch: Partial<ExtensionState>,
): Promise<ExtensionState> {
  const response = await sendStorageCommand<ExtensionState>({
    operation: "extension-state.update",
    patch: cloneStorageProxyValue(patch, "extension state patch"),
  });

  return cloneStorageProxyValue(response, "extension state response");
}

export async function updateTabSessionViaProxy(
  tabId: number,
  patch: Partial<TabRuntimeSessionState>,
): Promise<TabRuntimeSessionState> {
  return sendStorageCommand<TabRuntimeSessionState>({
    operation: "tab-session.update",
    tabId,
    patch,
  });
}

export async function clearTabSessionViaProxy(tabId: number): Promise<void> {
  await sendStorageCommand({
    operation: "tab-session.clear",
    tabId,
  });
}

export async function upsertCapabilityCacheViaProxy(
  url: string,
  capability: SiteLanguageCapability,
  probes: DetectionProbeResult[] = [],
): Promise<void> {
  await sendStorageCommand({
    operation: "capability-cache.upsert",
    url,
    capability,
    probes,
  });
}

export async function removeCapabilityCacheViaProxy(url: string): Promise<void> {
  await sendStorageCommand({
    operation: "capability-cache.remove",
    url,
  });
}

export async function clearCapabilityCacheViaProxy(): Promise<void> {
  await sendStorageCommand({
    operation: "capability-cache.clear",
  });
}

export async function upsertRecipeCacheViaProxy(
  url: string,
  capability: SiteLanguageCapability,
  probes: DetectionProbeResult[],
  options?: RecipeCacheOptions & { source?: SiteRecipeSource },
): Promise<unknown> {
  return sendStorageCommand({
    operation: "recipe-cache.upsert",
    url,
    capability,
    probes,
    options,
  });
}

export async function removeRecipeCacheViaProxy(url: string): Promise<void> {
  await sendStorageCommand({
    operation: "recipe-cache.remove",
    url,
  });
}

export async function clearRecipeCacheViaProxy(): Promise<void> {
  await sendStorageCommand({
    operation: "recipe-cache.clear",
  });
}

export async function upsertAiProviderStateViaProxy(
  state: AiProviderStateUpsertCommand["state"],
): Promise<void> {
  await sendStorageCommand({
    operation: "ai-provider-state.upsert",
    state,
  });
}

export async function clearAiProviderStateViaProxy(): Promise<void> {
  await sendStorageCommand({
    operation: "ai-provider-state.clear",
  } satisfies AiProviderStateClearCommand);
}

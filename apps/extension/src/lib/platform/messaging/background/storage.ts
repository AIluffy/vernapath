import {
  clearStoredAiProviderStates,
  setStoredAiProviderState,
} from "~/lib/domains/ai/runtime/model-state";
import {
  clearCapabilityCache,
  removeCachedCapability,
  setCachedCapability,
} from "~/lib/domains/language/capability-cache";
import {
  clearRecipeCache,
  invalidateRecipe,
  setCachedRecipe,
} from "~/lib/domains/language/recipe-cache";
import { clearTabSessionState, updateTabSessionState } from "~/lib/platform/runtime/session-state";
import type {
  ExtensionResponse,
  StorageLocalProxyMessage,
  StorageLocalProxyResponse,
} from "~/lib/platform/messaging/protocol";
import { storageLocalGet, storageLocalRemove, storageLocalSet } from "~/lib/platform/storage/local";
import { updateExtensionState } from "~/lib/platform/storage/state";

function cloneStorageResponseData<T>(data: T): T {
  if (typeof structuredClone !== "function") {
    return data;
  }

  try {
    return structuredClone(data) as T;
  } catch (error: unknown) {
    const cloneError = new Error("Storage proxy response data must be structured-cloneable.");
    (cloneError as Error & { cause?: unknown }).cause = error;
    throw cloneError;
  }
}

function createStorageResponse(data: unknown): StorageLocalProxyResponse {
  return {
    ok: true,
    type: "storage.local.proxy",
    data: cloneStorageResponseData(data),
  };
}

export function canHandleStorageBackgroundMessage(message: {
  type: string;
}): message is StorageLocalProxyMessage {
  return message.type === "storage.local.proxy";
}

export async function handleStorageBackgroundMessage(
  message: StorageLocalProxyMessage,
): Promise<ExtensionResponse> {
  switch (message.payload.operation) {
    case "get":
      return createStorageResponse(await storageLocalGet(message.payload.keys ?? null));
    case "set":
      await storageLocalSet(message.payload.items);
      return createStorageResponse({});
    case "remove":
      await storageLocalRemove(message.payload.keys);
      return createStorageResponse({});
    case "extension-state.patch":
    case "extension-state.update":
      return createStorageResponse(await updateExtensionState(message.payload.patch));
    case "tab-session.patch":
    case "tab-session.update":
      return createStorageResponse(
        await updateTabSessionState(message.payload.tabId, message.payload.patch),
      );
    case "tab-session.clear":
      await clearTabSessionState(message.payload.tabId);
      return createStorageResponse({});
    case "capability-cache.set":
    case "capability-cache.upsert":
      await setCachedCapability(
        message.payload.url,
        message.payload.capability,
        message.payload.probes ?? [],
      );
      return createStorageResponse({});
    case "capability-cache.remove":
      await removeCachedCapability(message.payload.url);
      return createStorageResponse({});
    case "capability-cache.clear":
      await clearCapabilityCache();
      return createStorageResponse({});
    case "recipe-cache.set":
    case "recipe-cache.upsert":
      return createStorageResponse(
        (await setCachedRecipe(
          message.payload.url,
          message.payload.capability,
          message.payload.probes,
          message.payload.options,
        )) ?? null,
      );
    case "recipe-cache.remove":
      await invalidateRecipe(message.payload.url);
      return createStorageResponse({});
    case "recipe-cache.clear":
      await clearRecipeCache();
      return createStorageResponse({});
    case "extension-state.ai-provider.upsert":
    case "ai-provider-state.upsert":
      await setStoredAiProviderState(message.payload.state);
      return createStorageResponse({});
    case "extension-state.ai-provider.clear":
    case "ai-provider-state.clear":
      await clearStoredAiProviderStates();
      return createStorageResponse({});
  }
}

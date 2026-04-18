import type {
  ExtensionResponse,
  StorageLocalProxyMessage,
  StorageLocalProxyResponse,
} from "~/lib/messaging/protocol";

type StorageGetKeys = string | string[] | Record<string, unknown> | null | undefined;
type StorageRemoveKeys = string | string[];
type StorageItems = Record<string, unknown>;

interface StorageAreaLike {
  get(keys?: StorageGetKeys): Promise<Record<string, unknown>>;
  set(items: StorageItems): Promise<void>;
  remove(keys: StorageRemoveKeys): Promise<void>;
}

interface ChromeStorageArea {
  get(keys: StorageGetKeys, callback: (items: Record<string, unknown>) => void): void;
  set(items: StorageItems, callback?: () => void): void;
  remove(keys: StorageRemoveKeys, callback?: () => void): void;
}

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
    local?: ChromeStorageArea;
  };
}

function getChromeApi(): ChromeApi | undefined {
  return (globalThis as typeof globalThis & { chrome?: ChromeApi }).chrome;
}

function getDirectLocalStorage(): StorageAreaLike | null {
  const browserApi = (globalThis as typeof globalThis & { browser?: typeof browser }).browser;
  if (browserApi?.storage?.local) {
    return browserApi.storage.local as StorageAreaLike;
  }

  const chromeApi = getChromeApi();
  const chromeStorage = chromeApi?.storage?.local;
  if (!chromeStorage) {
    return null;
  }

  const readLastError = (): Error | null => {
    const message = chromeApi?.runtime?.lastError?.message;
    return message ? new Error(message) : null;
  };

  return {
    get(keys) {
      return new Promise((resolve, reject) => {
        chromeStorage.get(keys, (items) => {
          const error = readLastError();
          if (error) {
            reject(error);
            return;
          }
          resolve(items);
        });
      });
    },
    set(items) {
      return new Promise((resolve, reject) => {
        chromeStorage.set(items, () => {
          const error = readLastError();
          if (error) {
            reject(error);
            return;
          }
          resolve();
        });
      });
    },
    remove(keys) {
      return new Promise((resolve, reject) => {
        chromeStorage.remove(keys, () => {
          const error = readLastError();
          if (error) {
            reject(error);
            return;
          }
          resolve();
        });
      });
    },
  };
}

export async function sendStorageProxyMessage(
  message: StorageLocalProxyMessage,
): Promise<StorageLocalProxyResponse> {
  const browserApi = (globalThis as typeof globalThis & { browser?: typeof browser }).browser;
  if (browserApi?.runtime?.sendMessage) {
    const response = (await browserApi.runtime.sendMessage(message)) as ExtensionResponse;
    if (!response.ok) {
      throw new Error(response.error);
    }
    return response as StorageLocalProxyResponse;
  }

  const chromeApi = getChromeApi();
  if (!chromeApi?.runtime?.sendMessage) {
    throw new Error("Extension runtime messaging is unavailable in this context.");
  }

  return await new Promise((resolve, reject) => {
    chromeApi.runtime?.sendMessage?.(message, (response) => {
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

      resolve(response as StorageLocalProxyResponse);
    });
  });
}

export async function storageLocalGet<T = unknown>(
  keys?: StorageGetKeys,
): Promise<Record<string, T | undefined>> {
  const storage = getDirectLocalStorage();
  if (storage) {
    return (await storage.get(keys)) as Record<string, T | undefined>;
  }

  const response = await sendStorageProxyMessage({
    type: "storage.local.proxy",
    payload: {
      operation: "get",
      keys: keys ?? null,
    },
  });
  return response.data as Record<string, T | undefined>;
}

export async function storageLocalSet(items: StorageItems): Promise<void> {
  const storage = getDirectLocalStorage();
  if (storage) {
    await storage.set(items);
    return;
  }

  await sendStorageProxyMessage({
    type: "storage.local.proxy",
    payload: {
      operation: "set",
      items,
    },
  });
}

export async function storageLocalRemove(keys: StorageRemoveKeys): Promise<void> {
  const storage = getDirectLocalStorage();
  if (storage) {
    await storage.remove(keys);
    return;
  }

  await sendStorageProxyMessage({
    type: "storage.local.proxy",
    payload: {
      operation: "remove",
      keys,
    },
  });
}

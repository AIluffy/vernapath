const runtimeMessageListeners = new Set<(...args: unknown[]) => unknown>();

const browserApi = {
  runtime: {
    id: "test-extension",
    lastError: undefined as { message?: string } | undefined,
    getURL(path = "") {
      return `chrome-extension://test-extension/${path.replace(/^\/+/, "")}`;
    },
    sendMessage() {
      return Promise.resolve(undefined);
    },
    onMessage: {
      addListener(listener: (...args: unknown[]) => unknown) {
        runtimeMessageListeners.add(listener);
      },
      removeListener(listener: (...args: unknown[]) => unknown) {
        runtimeMessageListeners.delete(listener);
      },
      hasListener(listener: (...args: unknown[]) => unknown) {
        return runtimeMessageListeners.has(listener);
      },
    },
  },
  tabs: {
    sendMessage() {
      return Promise.resolve(undefined);
    },
  },
  storage: {
    local: {},
  },
};

const globals = globalThis as typeof globalThis & {
  browser?: typeof browserApi;
  chrome?: typeof browserApi;
};

globals.browser ??= browserApi;
globals.chrome ??= browserApi;

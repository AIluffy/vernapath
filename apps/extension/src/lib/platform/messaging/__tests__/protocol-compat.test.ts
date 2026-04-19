import { describe, expect, it } from "vite-plus/test";
import type {
  ExtensionMessage as SplitExtensionMessage,
  StorageLocalProxyMessage as SplitStorageLocalProxyMessage,
} from "~/lib/platform/messaging/protocol";
import type {
  ExtensionMessage as LegacyExtensionMessage,
  StorageLocalProxyMessage as LegacyStorageLocalProxyMessage,
} from "~/lib/platform/messaging/protocol.ts";

describe("messaging protocol compatibility", () => {
  it("keeps the legacy protocol entrypoint assignable to the split protocol types", () => {
    const storageMessage: LegacyStorageLocalProxyMessage = {
      type: "storage.local.proxy",
      payload: {
        operation: "extension-state.patch",
        patch: {
          lightweightMode: false,
        },
      },
    };

    const splitStorageMessage: SplitStorageLocalProxyMessage = {
      type: "storage.local.proxy",
      payload: {
        operation: "extension-state.update",
        patch: {
          lightweightMode: true,
        },
      },
    };

    const legacyUnion: LegacyExtensionMessage = storageMessage;
    const splitUnion: SplitExtensionMessage = splitStorageMessage;

    expect(legacyUnion.type).toBe("storage.local.proxy");
    expect(splitUnion.type).toBe("storage.local.proxy");
  });
});

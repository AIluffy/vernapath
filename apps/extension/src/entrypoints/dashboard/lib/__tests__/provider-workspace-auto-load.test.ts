import { describe, expect, it } from "vite-plus/test";

import {
  getWasmNmtAutoInitializeKey,
  shouldAutoInitializeWasmNmtProvider,
} from "../provider-workspace-auto-load";

function createProviderItem(overrides: Record<string, unknown> = {}) {
  return {
    providerId: "wasm-nmt",
    translationProvider: {
      id: "wasm-nmt",
      loadPolicy: "on-select",
      wasmNmtModelLoad: {
        action: "initialize",
        busy: false,
        pairLabel: "en -> zh-CN",
        ready: false,
        status: "download-required",
      },
    },
    ...overrides,
  } as any;
}

describe("provider workspace auto load", () => {
  it("auto-initializes WASM NMT only when on-select has a pending initialize action", () => {
    expect(shouldAutoInitializeWasmNmtProvider(createProviderItem(), false)).toBe(true);
    expect(
      shouldAutoInitializeWasmNmtProvider(
        createProviderItem({
          translationProvider: {
            id: "wasm-nmt",
            loadPolicy: "manual",
            wasmNmtModelLoad: {
              action: "initialize",
              busy: false,
              ready: false,
            },
          },
        }),
        false,
      ),
    ).toBe(false);
    expect(
      shouldAutoInitializeWasmNmtProvider(
        createProviderItem({
          translationProvider: {
            id: "wasm-nmt",
            loadPolicy: "on-select",
            wasmNmtModelLoad: {
              action: null,
              busy: false,
              ready: true,
            },
          },
        }),
        false,
      ),
    ).toBe(false);
    expect(shouldAutoInitializeWasmNmtProvider(createProviderItem(), true)).toBe(false);
  });

  it("uses the WASM NMT default on-select policy when no override is stored", () => {
    expect(
      shouldAutoInitializeWasmNmtProvider(
        createProviderItem({
          translationProvider: {
            id: "wasm-nmt",
            wasmNmtModelLoad: {
              action: "initialize",
              busy: false,
              ready: false,
            },
          },
        }),
        false,
      ),
    ).toBe(true);
  });

  it("uses the requested pair as the repeat guard key", () => {
    expect(getWasmNmtAutoInitializeKey(createProviderItem(), false)).toBe(
      "wasm-nmt:en -> zh-CN:download-required",
    );
    expect(getWasmNmtAutoInitializeKey(createProviderItem(), true)).toBe("");
  });
});

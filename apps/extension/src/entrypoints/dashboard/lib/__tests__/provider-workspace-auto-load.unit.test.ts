import { describe, expect, it } from "vite-plus/test";

import {
  getWasmNmtAutoLoadKey,
  shouldAutoLoadWasmNmtProvider,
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
    expect(shouldAutoLoadWasmNmtProvider(createProviderItem(), false)).toBe(true);
    expect(
      shouldAutoLoadWasmNmtProvider(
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
      shouldAutoLoadWasmNmtProvider(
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
    expect(shouldAutoLoadWasmNmtProvider(createProviderItem(), true)).toBe(false);
  });

  it("uses the WASM NMT default on-select policy when no override is stored", () => {
    expect(
      shouldAutoLoadWasmNmtProvider(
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
    expect(getWasmNmtAutoLoadKey(createProviderItem(), false)).toBe(
      "wasm-nmt:en -> zh-CN:download-required",
    );
    expect(getWasmNmtAutoLoadKey(createProviderItem(), true)).toBe("");
  });
});

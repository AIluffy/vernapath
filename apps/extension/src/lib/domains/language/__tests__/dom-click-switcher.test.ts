import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

import { DomClickSwitcher } from "../switching/dom-click-switcher";
import { setCachedRecipe } from "../recipe-cache";
import type { DetectionProbeResult, DomLanguageMenuMetadata } from "../types";

const mocks = vi.hoisted(() => ({
  getStoredRecipeCache: vi.fn(),
  setStoredRecipeCache: vi.fn(),
  incrementMetric: vi.fn(),
}));

vi.mock("~/lib/platform/storage/local", () => ({
  clearRecipeCacheViaProxy: vi.fn(),
  removeRecipeCacheViaProxy: vi.fn(),
  shouldProxySharedStateMutation: () => false,
  upsertRecipeCacheViaProxy: vi.fn(),
}));

vi.mock("~/lib/platform/storage/state", () => ({
  getStoredRecipeCache: mocks.getStoredRecipeCache,
  setStoredRecipeCache: mocks.setStoredRecipeCache,
}));

vi.mock("~/lib/support/shared/metrics", () => ({
  incrementMetric: mocks.incrementMetric,
}));

function createSelectTargetMetadata(): DomLanguageMenuMetadata {
  return {
    items: [
      {
        code: "en",
        label: "English",
        elementPath: "option:nth-of-type(1)",
        controlPath: "select",
        selectorHint: "select",
        kind: "select-option",
        optionValue: "/",
      },
      {
        code: "pt-PT",
        label: "Português",
        elementPath: "option:nth-of-type(2)",
        controlPath: "select",
        selectorHint: "select",
        kind: "select-option",
        optionValue: "/pt-pt/",
      },
    ],
  };
}

function createDomProbe(metadata: DomLanguageMenuMetadata): DetectionProbeResult {
  return {
    detector: "dom-language-menu",
    languages: metadata.items.map((item) => item.code),
    switchMode: "dom-click",
    confidence: 0.9,
    metadata: metadata as unknown as Record<string, unknown>,
  };
}

describe("DomClickSwitcher", () => {
  beforeEach(() => {
    mocks.getStoredRecipeCache.mockResolvedValue({});
    mocks.setStoredRecipeCache.mockResolvedValue(undefined);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it("resolves URL-valued native select options as navigation targets", () => {
    vi.stubGlobal("window", {
      location: {
        href: "https://starlight.astro.build/",
      },
    });
    const switcher = new DomClickSwitcher({
      documentRef: {} as Document,
      probes: [createDomProbe(createSelectTargetMetadata())],
      url: "https://starlight.astro.build/",
      useRecipeHints: false,
    });

    expect(switcher.resolveTargetUrl("pt-PT")).toBe("https://starlight.astro.build/pt-pt/");
  });

  it("navigates directly for URL-valued native select options", async () => {
    const assign = vi.fn();
    const select = {
      value: "/",
      dispatchEvent: vi.fn(),
    };
    const documentRef = {
      querySelector: vi.fn((selector: string) => (selector === "select" ? select : null)),
    } as unknown as Document;
    vi.stubGlobal("window", {
      location: {
        href: "https://starlight.astro.build/",
        assign,
      },
    });
    vi.stubGlobal("Event", class TestEvent {});

    const switcher = new DomClickSwitcher({
      documentRef,
      probes: [createDomProbe(createSelectTargetMetadata())],
      url: "https://starlight.astro.build/",
      useRecipeHints: false,
    });

    await switcher.switchTo("pt-PT");

    expect(assign).toHaveBeenCalledWith("https://starlight.astro.build/pt-pt/");
    expect(select.dispatchEvent).not.toHaveBeenCalled();
  });

  it("does not let cached select hints collapse every language to the first option", async () => {
    await setCachedRecipe(
      "https://starlight.astro.build/",
      {
        pageLang: "en",
        supportedLanguages: [
          { code: "en", label: "English", source: "site", available: true, active: true },
          { code: "pt-PT", label: "Português", source: "site", available: true },
        ],
        switchMode: "dom-click",
        confidence: 0.92,
        capabilitySource: "heuristic",
      },
      [
        createDomProbe({
          ...createSelectTargetMetadata(),
          languageElementMap: {
            en: "select",
            "pt-PT": "select",
          },
        }),
      ],
      { source: "verified" },
    );

    vi.stubGlobal("window", {
      location: {
        href: "https://starlight.astro.build/",
        assign: vi.fn(),
      },
    });

    const switcher = new DomClickSwitcher({
      documentRef: {} as Document,
      probes: [createDomProbe(createSelectTargetMetadata())],
      url: "https://starlight.astro.build/",
    });

    expect(switcher.resolveTargetUrl("pt-PT")).toBe("https://starlight.astro.build/pt-pt/");
  });
});

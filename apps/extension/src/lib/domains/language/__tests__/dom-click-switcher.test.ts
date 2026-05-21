import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { DomClickSwitcher } from "../switching/dom-click-switcher";
import type { DetectionProbeResult, DomLanguageMenuMetadata } from "../types";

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
  afterEach(() => {
    vi.unstubAllGlobals();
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
});

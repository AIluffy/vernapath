import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { buildNativeSwitchAttempts } from "../switch-attempts";
import type { DetectionProbeResult, DomLanguageMenuMetadata } from "../types";

function createDomProbe(metadata: DomLanguageMenuMetadata): DetectionProbeResult {
  return {
    detector: "dom-language-menu",
    languages: metadata.items.map((item) => item.code),
    switchMode: "dom-click",
    confidence: 0.9,
    metadata: metadata as unknown as Record<string, unknown>,
  };
}

describe("buildNativeSwitchAttempts", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("tries URL-valued DOM select navigation before non-navigation DOM clicks", async () => {
    vi.stubGlobal("window", {
      location: {
        href: "https://starlight.astro.build/",
      },
    });
    const attempts = buildNativeSwitchAttempts(
      [
        createDomProbe({
          items: [
            {
              code: "pt-PT",
              label: "Português",
              elementPath: "option:nth-of-type(1)",
              controlPath: "select",
              selectorHint: "select",
              kind: "select-option",
              optionValue: "/pt-pt/",
            },
          ],
        }),
      ],
      {} as Document,
      "https://starlight.astro.build/",
      false,
    );

    expect(attempts[0]?.mode).toBe("dom-click");
    expect(attempts[0]?.navigation).toBe(true);
    expect(await attempts[0]?.canSwitchTo("pt-PT")).toBe(true);
    expect(attempts[0]?.resolveTargetUrl?.("pt-PT")).toBe(
      "https://starlight.astro.build/pt-pt/",
    );
    expect(attempts[1]?.mode).toBe("dom-click");
    expect(attempts[1]?.navigation).toBe(false);
  });
});

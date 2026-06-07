import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vite-plus/test";

const appStylesPath = fileURLToPath(
  new URL("../../../../../assets/styles/app.css", import.meta.url),
);
const providerEngineCardPath = fileURLToPath(
  new URL("../ProviderEngineCard.svelte", import.meta.url),
);

const appStylesSource = readFileSync(appStylesPath, "utf8");
const providerEngineCardSource = readFileSync(providerEngineCardPath, "utf8");

function getCssRule(source: string, selector: string): string {
  const escapedSelector = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = source.match(new RegExp(`${escapedSelector}\\s*\\{(?<body>[\\s\\S]*?)\\n\\s*\\}`));

  return match?.groups?.body ?? "";
}

describe("provider engine card layout", () => {
  it("lets provider cards grow instead of clipping setup guidance", () => {
    const cardStyles = getCssRule(appStylesSource, ".provider-engine-card");

    expect(cardStyles).not.toContain("max-h");
    expect(cardStyles).toContain("overflow-visible");
  });

  it("keeps status beside the provider title and centers actions", () => {
    const titleRowIndex = providerEngineCardSource.indexOf(
      'class="provider-engine-card-title-row"',
    );
    const statusBadgeIndex = providerEngineCardSource.indexOf("<StatusBadge");
    const sideIndex = providerEngineCardSource.indexOf('class="provider-engine-card-side"');
    const titleRowStyles = getCssRule(appStylesSource, ".provider-engine-card-title-row");
    const sideStyles = getCssRule(appStylesSource, ".provider-engine-card-side");
    const actionStyles = getCssRule(appStylesSource, ".provider-engine-actions");

    expect(titleRowIndex).toBeGreaterThanOrEqual(0);
    expect(statusBadgeIndex).toBeGreaterThan(titleRowIndex);
    expect(statusBadgeIndex).toBeLessThan(sideIndex);
    expect(titleRowStyles).toContain("flex-wrap");
    expect(sideStyles).toContain("justify-center");
    expect(actionStyles).toContain("justify-center");
  });
});

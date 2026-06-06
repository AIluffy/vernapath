import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vite-plus/test";
import { createProviderListGroups, type ProviderListItem } from "../provider-list-groups";

const providerListPath = fileURLToPath(new URL("../ProviderList.svelte", import.meta.url));
const providerWorkspaceSectionPath = fileURLToPath(
  new URL("../ProviderWorkspaceSection.svelte", import.meta.url),
);
const providerDisplayPath = fileURLToPath(
  new URL("../../../lib/settings-page-provider-display.ts", import.meta.url),
);
const providerListSource = readFileSync(providerListPath, "utf8");
const providerWorkspaceSectionSource = readFileSync(providerWorkspaceSectionPath, "utf8");
const providerDisplaySource = readFileSync(providerDisplayPath, "utf8");

const baseItem = {
  description: "Provider description",
  badges: [],
  typeLabel: "Provider",
  statusLabel: "checking",
  statusTone: "neutral",
  modelSummary: "Model: Not configured",
  inUse: false,
  selectable: true,
  connectLabel: "Connect",
  connectDisabled: false,
} satisfies Omit<ProviderListItem, "providerId" | "name" | "connected">;

function provider(providerId: string, connected = false): ProviderListItem {
  return {
    ...baseItem,
    providerId,
    name: providerId,
    connected,
  };
}

describe("provider list groups", () => {
  it("separates connected providers and collapses non-popular providers", () => {
    const groups = createProviderListGroups([
      provider("libretranslate"),
      provider("openai"),
      provider("ollama", true),
      provider("custom-internal"),
      provider("deepl"),
      provider("webllm", true),
      provider("tartu-nlp"),
      provider("anthropic"),
      provider("microsoft-translator"),
      provider("google-translate-free"),
      provider("lmstudio"),
    ]);

    expect(groups.connected.map((item) => item.providerId)).toEqual(["ollama", "webllm"]);
    expect(groups.popular.map((item) => item.providerId)).toEqual([
      "lmstudio",
      "openai",
      "anthropic",
      "google-translate-free",
      "deepl",
      "microsoft-translator",
    ]);
    expect(groups.additional.map((item) => item.providerId)).toEqual([
      "libretranslate",
      "custom-internal",
      "tartu-nlp",
    ]);
    expect(groups.visibleAdditional).toEqual([]);
    expect(groups.hiddenAdditionalCount).toBe(3);
  });

  it("shows collapsed providers when expanded", () => {
    const groups = createProviderListGroups([provider("openai"), provider("libretranslate")], {
      expanded: true,
    });

    expect(groups.popular.map((item) => item.providerId)).toEqual(["openai"]);
    expect(groups.visibleAdditional.map((item) => item.providerId)).toEqual(["libretranslate"]);
    expect(groups.hiddenAdditionalCount).toBe(0);
  });

  it("renders more providers as a collapsible section", () => {
    expect(providerListSource).toContain("createProviderListGroups");
    expect(providerListSource).toContain('i18n.t("settings.provider.connectedHeading")');
    expect(providerListSource).toContain('i18n.t("settings.provider.popularHeading")');
    expect(providerListSource).toContain('i18n.t("settings.provider.moreHeading")');
    expect(providerListSource).toContain('class="provider-more-heading"');
    expect(providerListSource).toContain('aria-controls="more-providers-list"');
    expect(providerListSource).toContain("aria-expanded={showAdditionalProviders}");
    expect(providerListSource).not.toContain("Show more providers");
  });

  it("keeps provider descriptions and badges available in the engine workspace view", () => {
    const item = provider("openai");

    expect(item.description).toBe("Provider description");
    expect(item.badges).toEqual([]);
    expect(providerWorkspaceSectionSource).toContain(
      "description: getProviderDisplayDescription(card.providerId, i18n)",
    );
    expect(providerWorkspaceSectionSource).toContain("card.description");
    expect(providerWorkspaceSectionSource).toContain("...card.badges");
  });

  it("keeps provider selection disabled state visible in the engine workspace view", () => {
    expect(providerDisplaySource).toContain("input.card.disabledReason");
    expect(providerDisplaySource).toContain("!input.card.selectable");
    expect(providerWorkspaceSectionSource).toContain(
      "const displayState = getProviderDisplayState(card)",
    );
    expect(providerWorkspaceSectionSource).toContain("issueLabel: displayState.issueLabel");
    expect(providerWorkspaceSectionSource).toContain("card?.selectable === false");
  });

  it("persists provider radio selection as selected fallback enablement", () => {
    expect(providerWorkspaceSectionSource).toContain("async function selectProvider");
    expect(providerWorkspaceSectionSource).toContain("await actions.onSelectedProviderChange");
  });
});

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vite-plus/test";

const providerDetailPath = fileURLToPath(new URL("../ProviderDetail.svelte", import.meta.url));
const localServerPanelPath = fileURLToPath(
  new URL("../LocalServerAdvancedPanel.svelte", import.meta.url),
);
const runtimeControllerPath = fileURLToPath(
  new URL("../../../lib/provider-detail-runtime-controller.svelte.ts", import.meta.url),
);
const providerDetailSource = readFileSync(providerDetailPath, "utf8");
const localServerPanelSource = readFileSync(localServerPanelPath, "utf8");
const runtimeControllerSource = readFileSync(runtimeControllerPath, "utf8");

describe("provider detail local server connection panel", () => {
  it("does not render generic AI provider connection fields for local server providers", () => {
    expect(providerDetailSource).toContain("{#if controller.genericAiProviderConnection}");
    expect(runtimeControllerSource).toContain(
      "localServerConnection ? null : getInput().item?.aiProvider",
    );
  });

  it("renders local server model rows as selection controls", () => {
    expect(runtimeControllerSource).toContain("function selectLocalServerModel(");
    expect(runtimeControllerSource).toContain('updateFallbackField(nextItem, "model", model.name)');
    expect(localServerPanelSource).toContain("aria-pressed={model.selected}");
    expect(localServerPanelSource).toContain("onclick={() => onModelSelect(item, model)}");
  });

  it("distinguishes selected models from currently running models", () => {
    expect(localServerPanelSource).toContain("{#each localServer.modelSections as section");
    expect(localServerPanelSource).toContain("section.emptyWhenReachable");
    expect(localServerPanelSource).toContain("section.emptyWhenUnavailable");
    expect(localServerPanelSource).toContain(
      '<span class="ollama-model-selected-label">{i18n.t("settings.provider.selected")}</span>',
    );
    expect(localServerPanelSource).not.toContain("currently active");
    expect(localServerPanelSource).not.toContain(
      '<span class="ollama-model-selected-label">Active</span>',
    );
  });

  it("does not repeat the local server inspection message inside the connection panel", () => {
    expect(providerDetailSource).toContain("{#if controller.localServerConnection}");
    expect(localServerPanelSource).not.toContain("<p>{localServer.message}</p>");
  });

  it("does not render provider default model controls in provider detail", () => {
    expect(providerDetailSource).not.toContain("Provider default model");
    expect(providerDetailSource).not.toContain("Model inventory");
    expect(providerDetailSource).not.toContain("toAiListId");
    expect(providerDetailSource).not.toContain("onAiProviderDefaultModelChange");
  });

  it("refreshes the active local server provider instead of hard-coding Ollama", () => {
    expect(providerDetailSource).toContain("actions.onRefreshLocalServerModels");
    expect(providerDetailSource).toContain("onRefreshLocalServerModels(localServer.providerId)");
  });
});

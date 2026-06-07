import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vite-plus/test";

const providerDetailPath = fileURLToPath(new URL("../ProviderDetail.svelte", import.meta.url));
const providerFactsPath = fileURLToPath(
  new URL("../ProviderManagementFacts.svelte", import.meta.url),
);
const wasmPanelPath = fileURLToPath(new URL("../WasmNmtRuntimePanel.svelte", import.meta.url));
const runtimeControllerPath = fileURLToPath(
  new URL("../../../lib/provider-detail-runtime-controller.svelte.ts", import.meta.url),
);
const providerDetailSource = readFileSync(providerDetailPath, "utf8");
const providerFactsSource = readFileSync(providerFactsPath, "utf8");
const wasmPanelSource = readFileSync(wasmPanelPath, "utf8");
const runtimeControllerSource = readFileSync(runtimeControllerPath, "utf8");
const removedStatusDetailClass = ["settings-status", "detail"].join("-");

function getSummaryAccordionSource(): string {
  const start = providerDetailSource.indexOf('<AccordionItem value="summary">');
  const end = providerDetailSource.indexOf("</AccordionItem>", start);

  if (start < 0 || end < 0) {
    throw new Error("Provider detail summary accordion markup was not found.");
  }

  return providerDetailSource.slice(start, end);
}

function getStandaloneModelAccordionSource(): string {
  const start = providerDetailSource.indexOf('<AccordionItem value="model">');
  const end = providerDetailSource.indexOf("</AccordionItem>", start);

  if (start < 0 || end < 0) {
    return "";
  }

  return providerDetailSource.slice(start, end);
}

describe("provider detail header", () => {
  it("renders lightweight provider management facts instead of a duplicate title header", () => {
    expect(providerDetailSource).not.toContain('<header class="provider-detail-header">');
    expect(providerDetailSource).toContain("<ProviderManagementFacts");
    expect(providerFactsSource).toContain('i18n.t("settings.provider.runtimeLocation")');
    expect(providerFactsSource).toContain('i18n.t("settings.provider.networkRequired")');
    expect(providerFactsSource).toContain('i18n.t("settings.provider.engineType")');
    expect(providerFactsSource).toContain('i18n.t("settings.provider.languagePackage")');
  });

  it("does not show transport as a provider detail field", () => {
    expect(providerDetailSource).not.toContain("<span>Transport</span>");
    expect(providerDetailSource).not.toContain('field.key === "transport"');
  });

  it("auto-initializes WASM NMT when on-select exposes a load action", () => {
    expect(runtimeControllerSource).toContain("shouldAutoLoadWasmNmtProvider(item, busy)");
    expect(runtimeControllerSource).toContain("actions.onInitializeWasm()");
  });

  it("does not render supplementary fallback, privacy, or advanced sections", () => {
    expect(providerDetailSource).not.toContain("showSupplementarySections");
    expect(providerDetailSource).not.toContain("Fallback behavior");
    expect(providerDetailSource).not.toContain("Privacy");
    expect(providerDetailSource).not.toContain("<span>Advanced</span>");
    expect(providerDetailSource).not.toContain("Refresh health");
    expect(providerDetailSource).not.toContain("Clear API key");
    expect(providerDetailSource).not.toContain("Clear cache");
    expect(providerDetailSource).not.toContain(removedStatusDetailClass);
  });

  it("places WASM NMT model controls inside the management details panel", () => {
    const modelAccordionSource = getStandaloneModelAccordionSource();

    expect(providerDetailSource).not.toContain("showModelSection");
    expect(getSummaryAccordionSource()).toContain("<WasmNmtRuntimePanel");
    expect(wasmPanelSource).toContain('i18n.t("settings.provider.wasmPair")');
    expect(wasmPanelSource).toContain("<SettingRow");
    expect(wasmPanelSource).toContain("wasm-nmt-pair-control");
    expect(wasmPanelSource).not.toContain("wasm-nmt-pair-detail");
    expect(wasmPanelSource).not.toContain("{load.detail}</span>");
    expect(wasmPanelSource).not.toContain('<div class="provider-runtime-panel">');
    expect(wasmPanelSource).toContain("{:else if load.action}");
    expect(wasmPanelSource).toContain("onRuntimeAction(provider)");
    expect(wasmPanelSource).toContain("getProviderRuntimeActionLabel(");
    expect(providerDetailSource).not.toContain('<AccordionItem value="model">');
    expect(modelAccordionSource).not.toContain("wasmNmtModelLoad");
    expect(modelAccordionSource).not.toContain('i18n.t("settings.provider.wasmPair")');
  });
});

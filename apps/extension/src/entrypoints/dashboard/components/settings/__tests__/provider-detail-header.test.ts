import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vite-plus/test";

const providerDetailPath = fileURLToPath(new URL("../ProviderDetail.svelte", import.meta.url));
const providerDetailSource = readFileSync(providerDetailPath, "utf8");
const removedStatusDetailClass = ["settings-status", "detail"].join("-");

function getProviderManagementInfoSource(): string {
  const start = providerDetailSource.indexOf('<div class="provider-management-info-list">');
  const end = providerDetailSource.indexOf("<Accordion", start);

  if (start < 0 || end < 0) {
    throw new Error("Provider management info list markup was not found.");
  }

  return providerDetailSource.slice(start, end);
}

function getWasmNmtModelPanelSource(): string {
  const summarySource = getSummaryAccordionSource();
  const controlIndex = summarySource.indexOf("wasm-nmt-pair-control");
  const start = summarySource.lastIndexOf("<SettingRow", controlIndex);
  const end = summarySource.indexOf("</SettingRow>", controlIndex);

  if (start < 0 || end < 0) {
    throw new Error("WASM NMT model panel markup was not found.");
  }

  return summarySource.slice(start, end + "</SettingRow>".length);
}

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
    const infoSource = getProviderManagementInfoSource();

    expect(providerDetailSource).not.toContain('<header class="provider-detail-header">');
    expect(infoSource).toContain('i18n.t("settings.provider.runtimeLocation")');
    expect(infoSource).toContain('i18n.t("settings.provider.networkRequired")');
    expect(infoSource).toContain('i18n.t("settings.provider.engineType")');
    expect(infoSource).toContain('i18n.t("settings.provider.languagePackage")');
  });

  it("does not show transport as a provider detail field", () => {
    expect(providerDetailSource).not.toContain("<span>Transport</span>");
    expect(providerDetailSource).not.toContain('field.key === "transport"');
  });

  it("auto-initializes WASM NMT when on-select exposes a load action", () => {
    expect(providerDetailSource).toContain("shouldAutoInitializeWasmNmtProvider(item, busy)");
    expect(providerDetailSource).toContain("actions.onInitializeWasm()");
  });

  it("does not render supplementary fallback, privacy, or advanced sections", () => {
    expect(providerDetailSource).not.toContain("showSupplementarySections");
    expect(providerDetailSource).not.toContain("Fallback behavior");
    expect(providerDetailSource).not.toContain("Privacy");
    expect(providerDetailSource).not.toContain("Advanced");
    expect(providerDetailSource).not.toContain("Refresh health");
    expect(providerDetailSource).not.toContain("Clear API key");
    expect(providerDetailSource).not.toContain("Clear cache");
    expect(providerDetailSource).not.toContain(removedStatusDetailClass);
  });

  it("places WASM NMT model controls inside the management details panel", () => {
    const wasmPanelSource = getWasmNmtModelPanelSource();
    const modelAccordionSource = getStandaloneModelAccordionSource();

    expect(providerDetailSource).not.toContain("showModelSection");
    expect(wasmPanelSource).toContain('i18n.t("settings.provider.wasmPair")');
    expect(wasmPanelSource).toContain("<SettingRow");
    expect(wasmPanelSource).toContain("wasm-nmt-pair-control");
    expect(wasmPanelSource).not.toContain("wasm-nmt-pair-detail");
    expect(wasmPanelSource).not.toContain("{load.detail}</span>");
    expect(wasmPanelSource).not.toContain('<div class="provider-runtime-panel">');
    expect(wasmPanelSource).toContain("{:else if load.action}");
    expect(wasmPanelSource).toContain("handleRuntimeAction(item.fallbackProvider!)");
    expect(wasmPanelSource).toContain("getRuntimeActionLabel(load.actionLabel");
    expect(providerDetailSource).not.toContain('<AccordionItem value="model">');
    expect(modelAccordionSource).not.toContain("wasmNmtModelLoad");
    expect(modelAccordionSource).not.toContain('i18n.t("settings.provider.wasmPair")');
  });
});

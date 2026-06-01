import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vite-plus/test";

const providerDetailPath = fileURLToPath(new URL("../ProviderDetail.svelte", import.meta.url));
const providerDetailSource = readFileSync(providerDetailPath, "utf8");
const removedStatusDetailClass = ["settings-status", "detail"].join("-");

function getProviderDetailHeaderSource(): string {
  const start = providerDetailSource.indexOf('<header class="provider-detail-header">');
  const end = providerDetailSource.indexOf("</header>", start);

  if (start < 0 || end < 0) {
    throw new Error("Provider detail header markup was not found.");
  }

  return providerDetailSource.slice(start, end);
}

function getWasmNmtModelPanelSource(): string {
  const connectionSource = getConnectionAccordionSource();
  const start = connectionSource.indexOf("{#if item.fallbackProvider?.wasmNmtModelLoad}");
  const end = connectionSource.indexOf("</AccordionContent>", start);

  if (start < 0 || end < 0) {
    throw new Error("WASM NMT model panel markup was not found.");
  }

  return connectionSource.slice(start, end);
}

function getConnectionAccordionSource(): string {
  const start = providerDetailSource.indexOf('<AccordionItem value="connection">');
  const end = providerDetailSource.indexOf("{#if showModelSection}", start);

  if (start < 0 || end < 0) {
    throw new Error("Provider detail connection accordion markup was not found.");
  }

  return providerDetailSource.slice(start, end);
}

function getStandaloneModelAccordionSource(): string {
  const start = providerDetailSource.indexOf('<AccordionItem value="model">');
  const end = providerDetailSource.indexOf("</AccordionItem>", start);

  if (start < 0 || end < 0) {
    throw new Error("Provider detail model accordion markup was not found.");
  }

  return providerDetailSource.slice(start, end);
}

describe("provider detail header", () => {
  it("renders only the provider title and description", () => {
    const headerSource = getProviderDetailHeaderSource();

    expect(headerSource).toContain("<h2>{item.label}</h2>");
    expect(headerSource).toContain("<p>{item.description}</p>");
    expect(headerSource).not.toContain("StatusBadge");
    expect(headerSource).not.toContain("settings-status-role");
    expect(headerSource).not.toContain("provider-detail-actions");
    expect(headerSource).not.toContain("settings-action-button");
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

  it("places WASM NMT model controls inside the connection panel", () => {
    const wasmPanelSource = getWasmNmtModelPanelSource();
    const modelAccordionSource = getStandaloneModelAccordionSource();

    expect(providerDetailSource).toContain(
      "const showModelSection = $derived(Boolean(item?.fallbackProvider?.webllmModelLoad));",
    );
    expect(wasmPanelSource).toContain("WASM NMT pair");
    expect(wasmPanelSource).toContain("{:else if load.action}");
    expect(wasmPanelSource).toContain("handleRuntimeAction(item.fallbackProvider!)");
    expect(wasmPanelSource).toContain("{load.actionLabel}");
    expect(modelAccordionSource).not.toContain("wasmNmtModelLoad");
    expect(modelAccordionSource).not.toContain("WASM NMT pair");
  });
});

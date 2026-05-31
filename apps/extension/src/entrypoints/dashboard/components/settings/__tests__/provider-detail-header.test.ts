import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vite-plus/test";

const providerDetailPath = fileURLToPath(new URL("../ProviderDetail.svelte", import.meta.url));
const providerDetailSource = readFileSync(providerDetailPath, "utf8");

function getProviderDetailHeaderSource(): string {
  const start = providerDetailSource.indexOf('<header class="provider-detail-header">');
  const end = providerDetailSource.indexOf("</header>", start);

  if (start < 0 || end < 0) {
    throw new Error("Provider detail header markup was not found.");
  }

  return providerDetailSource.slice(start, end);
}

function getWasmNmtModelPanelSource(): string {
  const start = providerDetailSource.indexOf("{#if item.fallbackProvider?.wasmNmtModelLoad}");
  const end = providerDetailSource.indexOf("{#if item.aiProvider}", start);

  if (start < 0 || end < 0) {
    throw new Error("WASM NMT model panel markup was not found.");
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

  it("hides supplementary provider sections for WASM NMT", () => {
    expect(providerDetailSource).toContain(
      'const showSupplementarySections = $derived(item?.providerId !== "wasm-nmt");',
    );
    expect(providerDetailSource).toContain("{#if showSupplementarySections}");
  });

  it("shows a manual WASM NMT load button in the model panel", () => {
    const wasmPanelSource = getWasmNmtModelPanelSource();

    expect(wasmPanelSource).toContain("{#if load.action}");
    expect(wasmPanelSource).toContain("handleRuntimeAction(item.fallbackProvider!)");
    expect(wasmPanelSource).toContain("{load.actionLabel}");
  });
});

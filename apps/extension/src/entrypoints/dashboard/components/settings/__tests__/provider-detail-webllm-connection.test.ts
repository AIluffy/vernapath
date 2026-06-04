import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vite-plus/test";

const providerDetailPath = fileURLToPath(new URL("../ProviderDetail.svelte", import.meta.url));
const providerConnectDialogPath = fileURLToPath(
  new URL("../ProviderConnectDialog.svelte", import.meta.url),
);
const providerWorkspaceSectionPath = fileURLToPath(
  new URL("../ProviderWorkspaceSection.svelte", import.meta.url),
);
const appCssPath = fileURLToPath(new URL("../../../../../assets/styles/app.css", import.meta.url));

const providerDetailSource = readFileSync(providerDetailPath, "utf8");
const providerConnectDialogSource = readFileSync(providerConnectDialogPath, "utf8");
const providerWorkspaceSectionSource = readFileSync(providerWorkspaceSectionPath, "utf8");
const appCssSource = readFileSync(appCssPath, "utf8");

function getAccordionSource(value: string): string {
  const start = providerDetailSource.indexOf(`<AccordionItem value="${value}">`);
  const end = providerDetailSource.indexOf("</AccordionItem>", start);

  if (start < 0 || end < 0) {
    throw new Error(`Provider detail ${value} accordion markup was not found.`);
  }

  return providerDetailSource.slice(start, end);
}

function getButtonSource(source: string, marker: string): string {
  const markerIndex = source.indexOf(marker);

  if (markerIndex < 0) {
    throw new Error(`Button marker ${marker} was not found.`);
  }

  const start = source.lastIndexOf("<button", markerIndex);
  const end = source.indexOf("</button>", markerIndex);

  if (start < 0 || end < 0) {
    throw new Error(`Button source for marker ${marker} was not found.`);
  }

  return source.slice(start, end);
}

describe("provider detail WebLLM connection panel", () => {
  it("places WebLLM common controls in management details and model controls in advanced settings", () => {
    const summarySource = getAccordionSource("summary");
    const advancedSource = getAccordionSource("advanced");

    expect(summarySource).toContain('i18n.t("settings.provider.browserModel")');
    expect(summarySource).toContain("onclick={cancelWebLlmLoad}");
    expect(summarySource).toContain("onclick={handleWebLlmStatusRefresh}");
    expect(advancedSource).toContain("webllmConnection");
    expect(advancedSource).toContain("webllm-model-management");
    expect(advancedSource).toContain('i18n.t("settings.provider.browserModels"');
    expect(advancedSource).toContain("handleWebLlmModelAction(model, event)");
    expect(advancedSource).toContain('class="settings-textarea"');
    expect(advancedSource).toContain("webllmConnection.effectiveSystemPrompt");
    expect(advancedSource).toContain("webllm-effective-prompt");
    expect(advancedSource).toContain('model.icon === "sparkles"');
    expect(advancedSource).toContain("<Sparkles");
  });

  it("does not render the internal WebLLM user prompt preview", () => {
    const advancedSource = getAccordionSource("advanced");

    expect(advancedSource).not.toContain("singleTranslationUserPrompt");
    expect(advancedSource).not.toContain("webllmUserPrompt");
    expect(advancedSource).not.toContain("webllm-user-prompt-preview");
  });

  it("keeps WebLLM model loading controls out of the connect dialog", () => {
    expect(providerConnectDialogSource).not.toContain("webllm-model-management");
    expect(providerConnectDialogSource).not.toContain("handleWebLlmModelAction");
    expect(providerConnectDialogSource).not.toContain("webllmConnection");
  });

  it("does not reopen the connect dialog from a connected WebLLM row", () => {
    expect(providerWorkspaceSectionSource).not.toContain("onOpenWebLlmModels");
    expect(providerWorkspaceSectionSource).not.toContain(
      'item.providerId === "webllm" && card.connected',
    );
    expect(providerWorkspaceSectionSource).not.toContain(
      'card.providerId === "webllm" && card.connectKind === "runtime"',
    );
  });

  it("removes the WebLLM discover-more link from the browser model panel", () => {
    expect(providerDetailSource).not.toContain("webllmConnection.discoverUrl");
  });

  it("keeps the WebLLM browser model list scrollable inside a bounded panel", () => {
    const listStart = appCssSource.indexOf(".webllm-model-list");
    const listEnd = appCssSource.indexOf("\n  }", listStart);

    if (listStart < 0 || listEnd < 0) {
      throw new Error("WebLLM model list styles were not found.");
    }

    const listStyles = appCssSource.slice(listStart, listEnd);

    expect(listStyles).toContain("max-height:");
    expect(listStyles).toContain("scrollbar-gutter: stable");
    expect(listStyles).toContain("@apply grid gap-2 overflow-auto");
  });

  it("renders disabled WebLLM model rows with setup guidance", () => {
    const advancedSource = getAccordionSource("advanced");

    expect(advancedSource).toContain("webllm-model-row-disabled");
    expect(advancedSource).toContain("model.disabledReason");
    expect(advancedSource).toContain("model.disabledHelp");
    expect(advancedSource).toContain("webllm-model-disabled-help");
    expect(advancedSource).toContain("aria-describedby=");
    expect(appCssSource).toContain(".webllm-model-row-disabled");
    expect(appCssSource).toContain(".webllm-model-disabled-help");
  });

  it("keeps WebLLM cancel and refresh controls clickable during model loading", () => {
    const summarySource = getAccordionSource("summary");
    const cancelSource = getButtonSource(summarySource, "onclick={cancelWebLlmLoad}");
    const refreshSource = getButtonSource(summarySource, "onclick={handleWebLlmStatusRefresh}");

    expect(cancelSource).toContain("disabled={webLlmCancelSubmitting}");
    expect(cancelSource).not.toContain("busy");
    expect(cancelSource).not.toContain("webLlmModelActionSubmitting");
    expect(refreshSource).toContain("disabled={webLlmRefreshSubmitting}");
    expect(refreshSource).not.toContain("busy");
    expect(refreshSource).not.toContain("webLlmModelActionSubmitting");
  });
});

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vite-plus/test";

const providerDetailPath = fileURLToPath(new URL("../ProviderDetail.svelte", import.meta.url));
const providerDetailSource = readFileSync(providerDetailPath, "utf8");

describe("provider detail Ollama connection panel", () => {
  it("does not render generic AI provider connection fields for Ollama", () => {
    expect(providerDetailSource).toContain("{#if genericAiProviderConnection}");
    expect(providerDetailSource).toContain(
      "const genericAiProviderConnection = $derived(item?.ollamaConnection ? null : item?.aiProvider);",
    );
  });

  it("renders downloaded model rows as selection controls", () => {
    expect(providerDetailSource).toContain("function selectOllamaModel(");
    expect(providerDetailSource).toContain('updateFallbackField(nextItem, "model", model.name)');
    expect(providerDetailSource).toContain("aria-pressed={model.selected}");
    expect(providerDetailSource).toContain("onclick={() => selectOllamaModel(item, model)}");
  });

  it("distinguishes selected models from currently running models", () => {
    expect(providerDetailSource).toContain("no models are currently running");
    expect(providerDetailSource).toContain("inspect running models");
    expect(providerDetailSource).toContain(
      '<span class="ollama-model-selected-label">Selected</span>',
    );
    expect(providerDetailSource).not.toContain("currently active");
    expect(providerDetailSource).not.toContain(
      '<span class="ollama-model-selected-label">Active</span>',
    );
  });

  it("does not repeat the Ollama inspection message inside the connection panel", () => {
    expect(providerDetailSource).toContain("{#if item.ollamaConnection}");
    expect(providerDetailSource).not.toContain("<p>{ollama.message}</p>");
  });

  it("does not render provider default model controls in provider detail", () => {
    expect(providerDetailSource).not.toContain("Provider default model");
    expect(providerDetailSource).not.toContain("Model inventory");
    expect(providerDetailSource).not.toContain("toAiListId");
    expect(providerDetailSource).not.toContain("onAiProviderDefaultModelChange");
  });
});

import { describe, expect, it, vi } from "vite-plus/test";

vi.mock("@mlc-ai/web-llm", () => ({
  prebuiltAppConfig: {
    model_list: [
      {
        model_id: "Llama-3.2-1B-Instruct-q4f16_1-MLC",
        vram_required_MB: 1128,
        low_resource_required: false,
        overrides: {
          context_window_size: 2048,
        },
      },
      {
        model_id: "SmolLM2-360M-Instruct-q4f16_1-MLC",
        vram_required_MB: 376.06,
        low_resource_required: true,
      },
      {
        model_id: "Qwen2.5-1.5B-Instruct-q4f16_1-MLC",
        vram_required_MB: 1629.75,
        low_resource_required: true,
      },
      {
        model_id: "Qwen2.5-Coder-3B-Instruct-q4f16_1-MLC",
        vram_required_MB: 2504.76,
        low_resource_required: true,
      },
      {
        model_id: "DeepSeek-R1-Distill-Qwen-7B-q4f16_1-MLC",
        vram_required_MB: 5106.67,
        overrides: {
          context_window_size: 4096,
        },
      },
      {
        model_id: "snowflake-arctic-embed-s-q0f32-MLC-b4",
        vram_required_MB: 238.71,
      },
    ],
  },
}));

import { DEFAULT_WEBLLM_MODEL } from "~/lib/domains/translation/provider-definitions";
import { getWebLlmModelOptions, isWebLlmTranslationModelId } from "../webllm-catalog";

describe("WebLLM catalog", () => {
  it("builds sorted translation-capable model options from WebLLM prebuiltAppConfig", async () => {
    await expect(getWebLlmModelOptions()).resolves.toEqual([
      {
        value: "gemini-nano",
        label: "Gemini Nano",
        vram: 0,
        contextWindow: 0,
        lowResource: true,
        family: "Chrome",
        browserEmbedded: true,
        pinned: true,
        sourceLabel: "Chrome embedded model",
      },
      {
        value: "Qwen2.5-1.5B-Instruct-q4f16_1-MLC",
        label: "Qwen2.5 1.5B Instruct q4f16_1",
        vram: 1629.75,
        contextWindow: 4096,
        lowResource: true,
        family: "Qwen2.5",
      },
    ]);
  });

  it("omits translation models that require more than 4 GB of browser memory", async () => {
    const options = await getWebLlmModelOptions();

    expect(options.map((option) => option.value)).not.toContain(
      "DeepSeek-R1-Distill-Qwen-7B-q4f16_1-MLC",
    );
  });

  it("keeps the default WebLLM model inside the selectable browser model set", async () => {
    const options = await getWebLlmModelOptions();

    expect(DEFAULT_WEBLLM_MODEL).toBe("gemini-nano");
    expect(options).toContainEqual(
      expect.objectContaining({
        value: DEFAULT_WEBLLM_MODEL,
        browserEmbedded: true,
      }),
    );
  });

  it("classifies WebLLM model ids for translation fallback", () => {
    expect(isWebLlmTranslationModelId("Qwen3-0.6B-q4f16_1-MLC")).toBe(true);
    expect(isWebLlmTranslationModelId("Qwen2.5-Coder-3B-Instruct-q4f16_1-MLC")).toBe(false);
    expect(isWebLlmTranslationModelId("Qwen2.5-Math-1.5B-Instruct-q4f16_1-MLC")).toBe(false);
    expect(isWebLlmTranslationModelId("Llama-3.2-1B-Instruct-q4f16_1-MLC")).toBe(false);
    expect(isWebLlmTranslationModelId("snowflake-arctic-embed-s-q0f32-MLC-b4")).toBe(false);
  });
});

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
    ],
  },
}));

import { getWebLlmModelOptions } from "../webllm-catalog";

describe("WebLLM catalog", () => {
  it("builds sorted model options from WebLLM prebuiltAppConfig", async () => {
    await expect(getWebLlmModelOptions()).resolves.toEqual([
      {
        value: "SmolLM2-360M-Instruct-q4f16_1-MLC",
        label: "SmolLM2 360M Instruct q4f16_1",
        vram: 376.06,
        contextWindow: 4096,
        lowResource: true,
        family: "SmolLM2",
      },
      {
        value: "Llama-3.2-1B-Instruct-q4f16_1-MLC",
        label: "Llama 3.2 1B Instruct q4f16_1",
        vram: 1128,
        contextWindow: 2048,
        lowResource: false,
        family: "Llama-3.2",
      },
    ]);
  });
});

import { prebuiltAppConfig } from "@mlc-ai/web-llm";

export interface WebLlmModelOption {
  value: string;
  label: string;
  vram: number;
  contextWindow: number;
  lowResource: boolean;
  family: string;
}

function formatModelLabel(modelId: string): string {
  return modelId.replace(/-MLC$/, "").replace(/-/g, " ");
}

function extractFamily(modelId: string): string {
  const match = modelId.match(/^(.+?)-\d+(?:\.\d+)?[BM](?:-|$)/);
  return match?.[1] ?? "Other";
}

export function getWebLlmModelOptions(): WebLlmModelOption[] {
  return prebuiltAppConfig.model_list
    .map((model) => ({
      value: model.model_id,
      label: formatModelLabel(model.model_id),
      vram: model.vram_required_MB ?? 0,
      contextWindow: model.overrides?.context_window_size ?? 4096,
      lowResource: model.low_resource_required ?? false,
      family: extractFamily(model.model_id),
    }))
    .sort((left, right) => left.vram - right.vram || left.value.localeCompare(right.value));
}

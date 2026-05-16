export interface WebLlmModelOption {
  value: string;
  label: string;
  vram: number;
  contextWindow: number;
  lowResource: boolean;
  family: string;
}

interface WebLlmPrebuiltModelRecord {
  model_id: string;
  vram_required_MB?: number;
  low_resource_required?: boolean;
  overrides?: {
    context_window_size?: number;
  };
}

interface WebLlmPrebuiltAppConfig {
  model_list: WebLlmPrebuiltModelRecord[];
}

type WebLlmModule = {
  prebuiltAppConfig: WebLlmPrebuiltAppConfig;
};

function formatModelLabel(modelId: string): string {
  return modelId.replace(/-MLC$/, "").replace(/-/g, " ");
}

function extractFamily(modelId: string): string {
  const match = modelId.match(/^(.+?)-\d+(?:\.\d+)?[BM](?:-|$)/);
  return match?.[1] ?? "Other";
}

async function loadPrebuiltModelRecords(): Promise<WebLlmPrebuiltModelRecord[]> {
  const { prebuiltAppConfig } = (await import("@mlc-ai/web-llm")) as WebLlmModule;
  return prebuiltAppConfig.model_list;
}

function toWebLlmModelOption(model: WebLlmPrebuiltModelRecord): WebLlmModelOption {
  return {
    value: model.model_id,
    label: formatModelLabel(model.model_id),
    vram: model.vram_required_MB ?? 0,
    contextWindow: model.overrides?.context_window_size ?? 4096,
    lowResource: model.low_resource_required ?? false,
    family: extractFamily(model.model_id),
  };
}

function compareWebLlmModelOptions(left: WebLlmModelOption, right: WebLlmModelOption): number {
  return left.vram - right.vram || left.value.localeCompare(right.value);
}

export async function getWebLlmModelOptions(): Promise<WebLlmModelOption[]> {
  const models = await loadPrebuiltModelRecords();
  return models.map(toWebLlmModelOption).sort(compareWebLlmModelOptions);
}

import { GEMINI_NANO_WEBLLM_MODEL } from "~/lib/domains/translation/provider-definitions";
import { readCachedJson, writeCachedJson } from "~/lib/support/shared/json-resource-cache";
import {
  isWebLlmTranslationModelId,
  isWebLlmTranslationModelSizeAllowed,
} from "./webllm-model-filters";

export {
  MAX_WEBLLM_TRANSLATION_MODEL_VRAM_MB,
  isWebLlmTranslationModelId,
  isWebLlmTranslationModelSizeAllowed,
} from "./webllm-model-filters";

export interface WebLlmModelOption {
  value: string;
  label: string;
  vram: number;
  contextWindow: number;
  lowResource: boolean;
  family: string;
  browserEmbedded?: boolean;
  pinned?: boolean;
  sourceLabel?: string;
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

let prebuiltModelRecordsPromise: Promise<WebLlmPrebuiltModelRecord[]> | undefined;

const WEBLLM_CATALOG_CACHE_NAMESPACE = "translate:webllm-catalog:v1";
const WEBLLM_PREBUILT_MODELS_CACHE_KEY =
  "https://vernapath.local/cache/webllm/prebuilt-models.json";

const PINNED_BROWSER_MODEL_OPTIONS: WebLlmModelOption[] = [
  {
    value: GEMINI_NANO_WEBLLM_MODEL,
    label: "Gemini Nano",
    vram: 0,
    contextWindow: 0,
    lowResource: true,
    family: "Chrome",
    browserEmbedded: true,
    pinned: true,
    sourceLabel: "Chrome embedded model",
  },
];

function formatModelLabel(modelId: string): string {
  return modelId.replace(/-MLC$/, "").replace(/-/g, " ");
}

function extractFamily(modelId: string): string {
  const match = modelId.match(/^(.+?)-\d+(?:\.\d+)?[BM](?:-|$)/);
  return match?.[1] ?? "Other";
}

function isWebLlmPrebuiltModelRecord(value: unknown): value is WebLlmPrebuiltModelRecord {
  return Boolean(
    value &&
    typeof value === "object" &&
    typeof (value as WebLlmPrebuiltModelRecord).model_id === "string",
  );
}

function isWebLlmPrebuiltModelRecordList(value: unknown): value is WebLlmPrebuiltModelRecord[] {
  return Array.isArray(value) && value.every(isWebLlmPrebuiltModelRecord);
}

async function loadPrebuiltModelRecords(): Promise<WebLlmPrebuiltModelRecord[]> {
  prebuiltModelRecordsPromise ??= (async () => {
    const cachedRecords = await readCachedJson<unknown>(
      WEBLLM_CATALOG_CACHE_NAMESPACE,
      WEBLLM_PREBUILT_MODELS_CACHE_KEY,
    );
    if (isWebLlmPrebuiltModelRecordList(cachedRecords)) {
      return cachedRecords;
    }

    const module = (await import("@mlc-ai/web-llm")) as WebLlmModule;
    const records = module.prebuiltAppConfig.model_list;
    await writeCachedJson(
      WEBLLM_CATALOG_CACHE_NAMESPACE,
      WEBLLM_PREBUILT_MODELS_CACHE_KEY,
      records,
    );
    return records;
  })().catch((error: unknown) => {
    prebuiltModelRecordsPromise = undefined;
    throw error;
  });

  return prebuiltModelRecordsPromise;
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
  const webLlmOptions = models
    .filter((model) => isWebLlmTranslationModelId(model.model_id))
    .map(toWebLlmModelOption)
    .filter(isWebLlmTranslationModelSizeAllowed)
    .sort(compareWebLlmModelOptions);

  return [
    ...PINNED_BROWSER_MODEL_OPTIONS,
    ...webLlmOptions.filter(
      (option) =>
        !PINNED_BROWSER_MODEL_OPTIONS.some((pinnedOption) => pinnedOption.value === option.value),
    ),
  ];
}

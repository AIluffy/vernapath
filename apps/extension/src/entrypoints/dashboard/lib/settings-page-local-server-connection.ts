import {
  DEFAULT_OLLAMA_CONTEXT_WINDOW,
  MIN_OLLAMA_CONTEXT_WINDOW,
  toOllamaApiEndpoint,
  type OllamaModelMetadata,
  type OllamaRunningModelMetadata,
} from "~/lib/domains/ai/providers/ollama";
import { getLmStudioApiBaseUrl } from "~/lib/domains/ai/providers/lmstudio-models";
import { DEFAULT_LM_STUDIO_BASE_URL } from "~/lib/domains/translation/provider-definitions";
import type { AppSettingsSummary } from "./app-settings-summary";
import type { DashboardTranslator } from "./dashboard-i18n";
import type {
  LmStudioConnectionModel,
  OllamaConnectionModel,
  OllamaConnectionModelItem,
} from "./settings-page-model-types";

export function isLocalServerProvider(providerId: string): boolean {
  return providerId === "ollama" || providerId === "lmstudio";
}

export function hasLocalServerConnection(providerId: string, summary: AppSettingsSummary): boolean {
  if (providerId === "ollama") {
    return summary.ollama.reachable;
  }

  if (providerId === "lmstudio") {
    return summary.lmstudio.reachable;
  }

  return false;
}

function normalizeOllamaConnectionItem(
  model: OllamaModelMetadata | OllamaRunningModelMetadata,
  selectedModel: string,
  selectable: boolean,
): OllamaConnectionModelItem {
  const runningModel = model as OllamaRunningModelMetadata;
  return {
    name: model.name,
    sizeLabel: model.sizeLabel,
    sizeVramLabel: runningModel.sizeVramLabel,
    digest: model.digest,
    modifiedAt: model.modifiedAt,
    expiresAt: runningModel.expiresAt,
    selected: model.name === selectedModel,
    selectable,
    deleteDisabled: true,
  };
}

function normalizeLocalServerModelItem(
  modelName: string,
  selectedModel: string,
  selectable: boolean,
): OllamaConnectionModelItem {
  return {
    name: modelName,
    selected: modelName === selectedModel,
    selectable,
    deleteDisabled: true,
  };
}

export function createOllamaConnectionModel(
  providerId: string,
  summary: AppSettingsSummary,
  i18n: DashboardTranslator,
): OllamaConnectionModel | undefined {
  if (providerId !== "ollama") {
    return undefined;
  }

  const providerConfig = summary.settings.translationProvider.providerConfigs?.ollama;
  const contextWindow = providerConfig?.contextWindow;
  const selectedModel = summary.ollama.selectedModel;
  const selectable = summary.ollama.reachable;

  return {
    providerId: "ollama",
    providerLabel: "Ollama",
    apiEndpoint: toOllamaApiEndpoint(providerConfig?.baseUrl ?? summary.ollama.baseUrl),
    apiEndpointDescription: i18n.t("settings.provider.ollamaEndpoint.description"),
    apiEndpointPlaceholder: "http://localhost:11434/api",
    rootBaseUrl: providerConfig?.baseUrl ?? summary.ollama.baseUrl,
    reachable: summary.ollama.reachable,
    message: summary.ollama.message,
    selectedModel,
    contextWindowEnabled: typeof contextWindow === "number",
    contextWindowValue: contextWindow ?? DEFAULT_OLLAMA_CONTEXT_WINDOW,
    contextWindowMin: MIN_OLLAMA_CONTEXT_WINDOW,
    runningModels: summary.ollama.runningModels.map((model) =>
      normalizeOllamaConnectionItem(model, selectedModel, selectable),
    ),
    downloadedModels: summary.ollama.downloadedModels.map((model) =>
      normalizeOllamaConnectionItem(model, selectedModel, selectable),
    ),
    modelSections: [
      {
        id: "running",
        label: i18n.t("settings.provider.runningModels"),
        icon: "bot",
        models: summary.ollama.runningModels.map((model) =>
          normalizeOllamaConnectionItem(model, selectedModel, selectable),
        ),
        emptyWhenReachable: i18n.t("settings.provider.ollamaRunningEmpty"),
        emptyWhenUnavailable: i18n.t("settings.provider.ollamaRunningUnavailable"),
        showDeleteAction: false,
      },
      {
        id: "downloaded",
        label: i18n.t("settings.provider.downloadedModels"),
        icon: "hard-drive",
        models: summary.ollama.downloadedModels.map((model) =>
          normalizeOllamaConnectionItem(model, selectedModel, selectable),
        ),
        emptyWhenReachable: i18n.t("settings.provider.ollamaDownloadedEmpty"),
        emptyWhenUnavailable: i18n.t("settings.provider.ollamaDownloadedUnavailable"),
        showDeleteAction: true,
      },
    ],
    discoverUrl: "https://ollama.com/library",
  };
}

export function createLmStudioConnectionModel(
  providerId: string,
  summary: AppSettingsSummary,
  i18n: DashboardTranslator,
): LmStudioConnectionModel | undefined {
  if (providerId !== "lmstudio") {
    return undefined;
  }

  const providerConfig = summary.settings.translationProvider.providerConfigs?.lmstudio;
  const contextWindow = providerConfig?.contextWindow;
  const rootBaseUrl = providerConfig?.baseUrl ?? summary.lmstudio.baseUrl;
  const selectedModel = summary.lmstudio.selectedModel;
  const selectable = summary.lmstudio.reachable;
  const models = summary.lmstudio.modelOptions.map((modelName) =>
    normalizeLocalServerModelItem(modelName, selectedModel, selectable),
  );

  return {
    providerId: "lmstudio",
    providerLabel: "LM Studio",
    apiEndpoint: getLmStudioApiBaseUrl(rootBaseUrl),
    apiEndpointDescription: i18n.t("settings.provider.lmstudioEndpoint.description"),
    apiEndpointPlaceholder: DEFAULT_LM_STUDIO_BASE_URL,
    rootBaseUrl,
    reachable: summary.lmstudio.reachable,
    message: summary.lmstudio.message,
    selectedModel,
    contextWindowEnabled: typeof contextWindow === "number",
    contextWindowValue: contextWindow ?? DEFAULT_OLLAMA_CONTEXT_WINDOW,
    contextWindowMin: MIN_OLLAMA_CONTEXT_WINDOW,
    runningModels: [],
    downloadedModels: models,
    modelSections: [
      {
        id: "available",
        label: i18n.t("settings.provider.availableModels"),
        icon: "hard-drive",
        models,
        emptyWhenReachable: i18n.t("settings.provider.lmstudioModelsEmpty"),
        emptyWhenUnavailable: i18n.t("settings.provider.lmstudioModelsUnavailable"),
        showDeleteAction: true,
      },
    ],
    discoverUrl: "https://lmstudio.ai/docs/developer/rest",
  };
}

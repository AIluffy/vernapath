import type { WebLlmModelOption } from "~/lib/domains/ai/webllm-catalog";
import {
  isWebLlmTranslationModelId,
  isWebLlmTranslationModelSizeAllowed,
} from "~/lib/domains/ai/webllm-model-filters";
import { createTranslationSystemPrompt } from "~/lib/domains/ai/providers/translation-prompt";
import {
  DEFAULT_WEBLLM_TRANSLATION_PROMPT,
  GEMINI_NANO_WEBLLM_MODEL,
} from "~/lib/domains/translation/provider-definitions";
import type { AppSettingsSummary } from "./app-settings-summary";
import type { DashboardTranslator } from "./dashboard-i18n";
import type {
  BuildSettingsPageModelOptions,
  WebLlmConnectionModel,
  WebLlmConnectionModelItem,
  WebLlmFallbackModelLoad,
} from "./settings-page-model-types";
import { createFallbackWebLlmModelOption } from "./settings-page-webllm";

const WEBLLM_DISCOVER_URL = "https://webllm.mlc.ai/docs/user/";

function formatWebLlmSizeLabel(vramMb: number, i18n: DashboardTranslator): string {
  if (!Number.isFinite(vramMb) || vramMb <= 0) {
    return i18n.t("settings.provider.sizeUnavailable");
  }

  if (vramMb >= 1024) {
    const value = vramMb / 1024;
    return `${value >= 10 ? value.toFixed(0) : value.toFixed(1)} GB`;
  }

  return `${Math.round(vramMb)} MB`;
}

function formatWebLlmContextLabel(contextWindow: number, i18n: DashboardTranslator): string {
  if (!Number.isFinite(contextWindow) || contextWindow <= 0) {
    return i18n.t("settings.provider.contextUnavailable");
  }

  return i18n.t("settings.provider.tokenContext", {
    count: contextWindow.toLocaleString(i18n.locale),
  });
}

function resolveWebLlmConnectionModelOptions(input: {
  selectedModel: string;
  runtimeModel: string;
  cachedModels: readonly string[];
  options: BuildSettingsPageModelOptions;
}): WebLlmModelOption[] {
  const modelMap = new Map<string, WebLlmModelOption>();
  const catalogLoaded = (input.options.webllmModelOptions?.length ?? 0) > 0;
  modelMap.set(GEMINI_NANO_WEBLLM_MODEL, createFallbackWebLlmModelOption(GEMINI_NANO_WEBLLM_MODEL));

  for (const option of (input.options.webllmModelOptions ?? []).filter(
    isWebLlmTranslationModelSizeAllowed,
  )) {
    modelMap.set(option.value, option);
  }

  for (const model of [input.selectedModel, input.runtimeModel, ...input.cachedModels]) {
    const normalizedModel = model.trim();
    if (normalizedModel && !modelMap.has(normalizedModel)) {
      if (catalogLoaded && isWebLlmTranslationModelId(normalizedModel)) {
        continue;
      }
      modelMap.set(normalizedModel, createFallbackWebLlmModelOption(normalizedModel));
    }
  }

  return [...modelMap.values()];
}

function getWebLlmConnectionAction(
  option: WebLlmModelOption,
  runtimeLoad: WebLlmFallbackModelLoad | null,
): Pick<WebLlmConnectionModelItem, "action" | "actionLabel"> {
  if (option.browserEmbedded) {
    return { action: null };
  }

  if (!runtimeLoad || runtimeLoad.model !== option.value || !runtimeLoad.action) {
    return { action: null };
  }

  if (runtimeLoad.action === "retry") {
    return { action: "retry", actionLabel: runtimeLoad.actionLabel };
  }

  return {
    action: runtimeLoad.cached ? "initialize" : "download",
    actionLabel: runtimeLoad.actionLabel,
  };
}

function getGeminiNanoSupportBlock(
  summary: AppSettingsSummary,
  i18n: DashboardTranslator,
): Pick<WebLlmConnectionModelItem, "disabledReason" | "disabledHelp" | "selectable"> | null {
  const state = summary.runtime.webllmRuntimeState;

  if (
    state?.model !== GEMINI_NANO_WEBLLM_MODEL ||
    (state.state !== "unsupported" && state.supported !== false)
  ) {
    return null;
  }

  return {
    selectable: false,
    disabledReason: state.lastError ?? i18n.t("settings.provider.geminiNanoUnsupported.reason"),
    disabledHelp: i18n.t("settings.provider.geminiNanoUnsupported.help"),
  };
}

export function createWebLlmConnectionModel(
  providerId: string,
  summary: AppSettingsSummary,
  options: BuildSettingsPageModelOptions,
  runtimeLoad: WebLlmFallbackModelLoad | null,
  i18n: DashboardTranslator,
): WebLlmConnectionModel | undefined {
  if (providerId !== "webllm") {
    return undefined;
  }

  const providerConfig = summary.settings.fallbackTranslation.providerConfigs?.webllm;
  const selectedModel =
    providerConfig?.model ||
    summary.settings.preferredWebllmModel ||
    runtimeLoad?.model ||
    summary.runtime.webllmRuntimeState?.model ||
    "";
  const runtimeModel = runtimeLoad?.runtimeModel || summary.runtime.webllmRuntimeState?.model || "";
  const cachedModels = summary.webllmCachedModels;
  const cachedModelSet = new Set(cachedModels);
  const sourceLang =
    summary.settings.sourceLanguage && summary.settings.sourceLanguage !== "auto"
      ? summary.settings.sourceLanguage
      : summary.runtime.currentLanguagePair?.source;
  const targetLang =
    summary.runtime.currentLanguagePair?.target || summary.settings.defaultTargetLanguage;
  const modelOptions = resolveWebLlmConnectionModelOptions({
    selectedModel,
    runtimeModel,
    cachedModels,
    options,
  });

  return {
    selectedModel,
    runtimeModel,
    effectiveSystemPrompt: createTranslationSystemPrompt(
      {
        sourceLang,
        targetLang,
        text: "",
        prompt: providerConfig?.prompt,
      },
      DEFAULT_WEBLLM_TRANSLATION_PROMPT,
    ),
    discoverUrl: WEBLLM_DISCOVER_URL,
    models: modelOptions.map((option) => {
      const browserEmbedded = option.browserEmbedded === true;
      const supportBlock = browserEmbedded ? getGeminiNanoSupportBlock(summary, i18n) : null;
      const sizeLabel = browserEmbedded
        ? (option.sourceLabel ?? i18n.t("settings.provider.browserEmbeddedModel"))
        : formatWebLlmSizeLabel(option.vram, i18n);
      const contextLabel = browserEmbedded
        ? ""
        : formatWebLlmContextLabel(option.contextWindow, i18n);
      const cached = browserEmbedded || cachedModelSet.has(option.value);
      const statusLabel = browserEmbedded
        ? i18n.t("settings.provider.downloaded")
        : cached
          ? i18n.t("settings.provider.cached")
          : i18n.t("settings.provider.notLoaded");

      return {
        value: option.value,
        label: option.label,
        sizeLabel,
        contextLabel,
        cached,
        selected: option.value === selectedModel,
        runtimeSelected: option.value === runtimeModel,
        browserEmbedded,
        icon: browserEmbedded ? "sparkles" : "hard-drive",
        detailLabel: browserEmbedded
          ? sizeLabel
          : `${sizeLabel} · ${contextLabel} · ${statusLabel}`,
        statusLabel,
        selectable: supportBlock?.selectable ?? (browserEmbedded || runtimeLoad?.busy !== true),
        disabledReason: supportBlock?.disabledReason,
        disabledHelp: supportBlock?.disabledHelp,
        ...getWebLlmConnectionAction(option, runtimeLoad),
      };
    }),
  };
}

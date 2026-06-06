import {
  createWasmNmtRuntimeLoadModel,
  createWebLlmRuntimeLoadModel,
} from "~/lib/support/observability/runtime-load-models";
import type { TranslationProviderId } from "~/lib/domains/translation/providers/registry";
import {
  getTranslationProviderDefinition,
  getTranslationProviderPresentation,
  TRANSLATION_PROVIDER_GROUPS,
  type TranslationProviderGroupId,
} from "~/lib/domains/translation/provider-definitions";
import type { AppSettingsSummary } from "./app-settings-summary";
import type { DashboardMessageKey, DashboardTranslator } from "./dashboard-i18n";
import type {
  BuildSettingsPageModelOptions,
  TranslationProviderCardModel,
  TranslationProviderGroupModel,
  WasmNmtTranslationModelLoad,
  WebLlmTranslationModelLoad,
} from "./settings-page-model-types";
import { createProviderConfigFieldModels } from "./settings-page-provider-fields";

function createProviderWebLlmModelLoad(
  providerId: TranslationProviderId,
  summary: AppSettingsSummary,
): WebLlmTranslationModelLoad | null {
  if (providerId !== "webllm") {
    return null;
  }

  const providerConfig = summary.settings.translationProvider.providerConfigs?.webllm;
  return createWebLlmRuntimeLoadModel({
    activeProviderId: "webllm",
    model: providerConfig?.model,
    runtimeState: summary.runtime.webllmRuntimeState,
    cachedModels: summary.webllmCachedModels,
    fallbackState: "checking",
  });
}

function createProviderWasmNmtModelLoad(
  providerId: TranslationProviderId,
  summary: AppSettingsSummary,
): WasmNmtTranslationModelLoad | null {
  if (providerId !== "wasm-nmt") {
    return null;
  }

  return createWasmNmtRuntimeLoadModel({
    activeProviderId: "wasm-nmt",
    runtimeState: summary.runtime.wasmNmtRuntimeState,
    sourceLanguage:
      summary.runtime.currentLanguagePair?.source || summary.settings.sourceLanguage || "auto",
    targetLanguage:
      summary.runtime.currentLanguagePair?.target || summary.settings.defaultTargetLanguage,
    registryUrl: summary.settings.translationProvider.providerConfigs?.["wasm-nmt"]?.registryUrl,
  });
}

function createTranslationProviderCardModel(
  provider: AppSettingsSummary["providers"][number],
  summary: AppSettingsSummary,
  options: BuildSettingsPageModelOptions,
  i18n: DashboardTranslator,
): TranslationProviderCardModel | null {
  if (provider.kind !== "provider") {
    return null;
  }

  const providerId = provider.id as TranslationProviderId;
  const definition = getTranslationProviderDefinition(providerId);
  const presentation = getTranslationProviderPresentation(definition);
  if (!presentation) {
    return null;
  }

  const providerConfig = summary.settings.translationProvider.providerConfigs?.[providerId];
  return {
    id: providerId,
    groupId: presentation.groupId,
    name: provider.name,
    role: provider.role,
    description: provider.description,
    providerClass: provider.providerClass,
    state: provider.state,
    detail: provider.detail,
    actionLabel: provider.actionLabel,
    badges: provider.badges,
    isActive: summary.settings.translationProvider.selection.activeProviderId === providerId,
    isRemote: provider.isRemote === true,
    isEnabled: provider.isEnabled ?? providerConfig?.enabled !== false,
    transport: providerConfig?.transport ?? provider.transport,
    baseUrl: providerConfig?.baseUrl,
    model: providerConfig?.model,
    loadPolicy: providerConfig?.loadPolicy,
    configFields: createProviderConfigFieldModels(providerId, summary, options, i18n),
    webllmModelLoad: createProviderWebLlmModelLoad(providerId, summary),
    wasmNmtModelLoad: createProviderWasmNmtModelLoad(providerId, summary),
  };
}

function getProviderGroupMessageKey(
  groupId: TranslationProviderGroupId,
  field: "label" | "description",
): DashboardMessageKey {
  const keyByGroupId: Record<
    TranslationProviderGroupId,
    { label: DashboardMessageKey; description: DashboardMessageKey }
  > = {
    "local-llm": {
      label: "settings.provider.group.localLlm.label",
      description: "settings.provider.group.localLlm.description",
    },
    offline: {
      label: "settings.provider.group.offline.label",
      description: "settings.provider.group.offline.description",
    },
    "remote-api": {
      label: "settings.provider.group.remoteApi.label",
      description: "settings.provider.group.remoteApi.description",
    },
    "remote-llm": {
      label: "settings.provider.group.remoteLlm.label",
      description: "settings.provider.group.remoteLlm.description",
    },
  };

  return keyByGroupId[groupId][field];
}

export function createTranslationProviderGroups(
  summary: AppSettingsSummary,
  options: BuildSettingsPageModelOptions,
  i18n: DashboardTranslator,
): TranslationProviderGroupModel[] {
  const providers = summary.providers
    .map((provider) => createTranslationProviderCardModel(provider, summary, options, i18n))
    .filter((provider): provider is TranslationProviderCardModel => Boolean(provider))
    .sort((left, right) => {
      const leftPresentation = getTranslationProviderPresentation(
        getTranslationProviderDefinition(left.id),
      );
      const rightPresentation = getTranslationProviderPresentation(
        getTranslationProviderDefinition(right.id),
      );
      return (
        (leftPresentation?.sortOrder ?? 0) - (rightPresentation?.sortOrder ?? 0) ||
        left.name.localeCompare(right.name)
      );
    });
  const groupsById = new Map<TranslationProviderGroupId, TranslationProviderCardModel[]>();

  for (const provider of providers) {
    groupsById.set(provider.groupId, [...(groupsById.get(provider.groupId) ?? []), provider]);
  }

  return Object.values(TRANSLATION_PROVIDER_GROUPS)
    .sort((left, right) => left.sortOrder - right.sortOrder)
    .map((group) => ({
      id: group.groupId,
      label: i18n.t(getProviderGroupMessageKey(group.groupId, "label")),
      description: i18n.t(getProviderGroupMessageKey(group.groupId, "description")),
      providers: groupsById.get(group.groupId) ?? [],
    }))
    .filter((group) => group.providers.length > 0);
}

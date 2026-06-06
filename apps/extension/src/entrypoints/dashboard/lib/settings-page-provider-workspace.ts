import type { TranslationProviderId } from "~/lib/domains/translation/providers/registry";
import {
  TARTU_NLP_PROVIDER_ID,
  resolveTartuNlpPairSupport,
} from "~/lib/domains/translation/providers/tartu-nlp-language-pairs";
import type { AppSettingsSummary } from "./app-settings-summary";
import type { DashboardTranslator } from "./dashboard-i18n";
import {
  createLmStudioConnectionModel,
  createOllamaConnectionModel,
  hasLocalServerConnection,
} from "./settings-page-local-server-connection";
import type {
  BuildSettingsPageModelOptions,
  FallbackProviderGroupModel,
  ProviderWorkspaceCardModel,
  ProviderWorkspaceConfigItemModel,
  ProviderWorkspaceModel,
} from "./settings-page-model-types";
import {
  createProviderWorkspaceConnectModel,
  getProviderWorkspaceStatusLabel,
  getProviderWorkspaceTone,
  hasRuntimeConnection,
  isProviderConnected,
} from "./settings-page-provider-connect";
import { createWebLlmConnectionModel } from "./settings-page-webllm-connection";

const HIDDEN_PROVIDER_WORKSPACE_PROVIDER_IDS = new Set<string>(["gateway"]);
const FIRST_PROVIDER_WORKSPACE_PROVIDER_ID = "wasm-nmt";

function getProviderWorkspaceSelectionBlock(input: {
  providerId: string;
  summary: AppSettingsSummary;
}): Pick<ProviderWorkspaceCardModel, "selectable" | "disabledReason"> {
  if (input.providerId !== TARTU_NLP_PROVIDER_ID) {
    return { selectable: true };
  }

  const pairSupport = resolveTartuNlpPairSupport(
    input.summary.runtime.currentLanguagePair?.source ?? input.summary.settings.sourceLanguage,
    input.summary.settings.defaultTargetLanguage,
  );
  if (!pairSupport || pairSupport.supported) {
    return { selectable: true };
  }

  return {
    selectable: false,
    disabledReason: pairSupport.reason,
  };
}

export function createProviderWorkspace(
  summary: AppSettingsSummary,
  fallbackProviderGroups: FallbackProviderGroupModel[],
  options: BuildSettingsPageModelOptions,
  i18n: DashboardTranslator,
): ProviderWorkspaceModel {
  const fallbackProviders = fallbackProviderGroups.flatMap((group) => group.providers);
  const fallbackById = new Map(fallbackProviders.map((provider) => [provider.id, provider]));
  const aiById = new Map(summary.ai.providers.map((provider) => [provider.id, provider]));
  const visibleProviderIds = [
    ...fallbackProviders.map((provider) => provider.id),
    ...summary.ai.providers
      .map((provider) => provider.id)
      .filter((providerId) => !fallbackById.has(providerId as TranslationProviderId)),
  ].filter((providerId) => !HIDDEN_PROVIDER_WORKSPACE_PROVIDER_IDS.has(providerId));
  const providerIds = [
    ...visibleProviderIds.filter(
      (providerId) => providerId === FIRST_PROVIDER_WORKSPACE_PROVIDER_ID,
    ),
    ...visibleProviderIds.filter(
      (providerId) => providerId !== FIRST_PROVIDER_WORKSPACE_PROVIDER_ID,
    ),
  ];

  const configItems = providerIds.map((providerId) => {
    const fallbackProvider = fallbackById.get(providerId as TranslationProviderId) ?? null;
    const aiProvider = aiById.get(providerId) ?? null;
    const label = fallbackProvider?.name ?? aiProvider?.label ?? providerId;
    const description =
      fallbackProvider?.description ??
      (aiProvider
        ? i18n.t("settings.provider.catalogBackedDescription", { label: aiProvider.label })
        : providerId);
    const badges = [
      ...(fallbackProvider?.badges ?? []),
      aiProvider?.catalogSource,
      aiProvider?.transport,
      aiProvider?.credential.authMode === "oauth" || aiProvider?.credential.hasOAuth
        ? "OAuth"
        : undefined,
      aiProvider?.credential.hasApiKey ? i18n.t("settings.provider.apiKeyBadge") : undefined,
    ].filter((badge, index, collection): badge is string =>
      Boolean(badge && collection.indexOf(badge) === index),
    );
    const connect = createProviderWorkspaceConnectModel({
      providerId,
      label,
      fallbackProvider,
      aiProvider,
      runtimeConnected: hasRuntimeConnection(providerId, summary),
      localServerConnected: hasLocalServerConnection(providerId, summary),
      i18n,
    });

    return {
      providerId,
      label,
      description,
      badges,
      statusLabel: getProviderWorkspaceStatusLabel(fallbackProvider, aiProvider, i18n),
      statusTone: getProviderWorkspaceTone(fallbackProvider, aiProvider),
      fallbackProvider,
      aiProvider,
      connect,
      ollamaConnection: createOllamaConnectionModel(providerId, summary, i18n),
      lmstudioConnection: createLmStudioConnectionModel(providerId, summary, i18n),
      webllmConnection: createWebLlmConnectionModel(
        providerId,
        summary,
        options,
        fallbackProvider?.webllmModelLoad ?? null,
        i18n,
      ),
    } satisfies ProviderWorkspaceConfigItemModel;
  });

  const cards = configItems.map((item) => {
    const selectionBlock = getProviderWorkspaceSelectionBlock({
      providerId: item.providerId,
      summary,
    });
    const connected = isProviderConnected({
      fallbackProvider: item.fallbackProvider,
      aiProvider: item.aiProvider,
      connect: item.connect,
    });

    return {
      providerId: item.providerId,
      label: item.label,
      description: item.description,
      badges: item.badges,
      statusLabel: item.statusLabel,
      statusTone: item.statusTone,
      connectLabel: connected
        ? i18n.t("provider.connection.connected")
        : i18n.t("provider.connection.connect"),
      disconnectLabel: i18n.t("provider.connection.disconnect"),
      connectKind: item.connect.kind,
      connected,
      isSelectedFallback: item.fallbackProvider?.isSelected ?? false,
      selectable: selectionBlock.selectable,
      disabledReason: selectionBlock.disabledReason,
      hasFallbackConfig: Boolean(item.fallbackProvider),
      hasAiConfig: Boolean(item.aiProvider),
    } satisfies ProviderWorkspaceCardModel;
  });

  return {
    selectedProviderId:
      cards.find((card) => card.isSelectedFallback)?.providerId ?? cards[0]?.providerId ?? "",
    cards,
    configItems,
  };
}

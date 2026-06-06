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
  TranslationProviderGroupModel,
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
  translationProviderGroups: TranslationProviderGroupModel[],
  options: BuildSettingsPageModelOptions,
  i18n: DashboardTranslator,
): ProviderWorkspaceModel {
  const translationProviders = translationProviderGroups.flatMap((group) => group.providers);
  const translationProviderById = new Map(
    translationProviders.map((provider) => [provider.id, provider]),
  );
  const aiById = new Map(summary.ai.providers.map((provider) => [provider.id, provider]));
  const visibleProviderIds = [
    ...translationProviders.map((provider) => provider.id),
    ...summary.ai.providers
      .map((provider) => provider.id)
      .filter((providerId) => !translationProviderById.has(providerId as TranslationProviderId)),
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
    const translationProvider =
      translationProviderById.get(providerId as TranslationProviderId) ?? null;
    const aiProvider = aiById.get(providerId) ?? null;
    const label = translationProvider?.name ?? aiProvider?.label ?? providerId;
    const description =
      translationProvider?.description ??
      (aiProvider
        ? i18n.t("settings.provider.catalogBackedDescription", { label: aiProvider.label })
        : providerId);
    const badges = [
      ...(translationProvider?.badges ?? []),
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
      translationProvider,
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
      statusLabel: getProviderWorkspaceStatusLabel(translationProvider, aiProvider, i18n),
      statusTone: getProviderWorkspaceTone(translationProvider, aiProvider),
      translationProvider,
      aiProvider,
      connect,
      ollamaConnection: createOllamaConnectionModel(providerId, summary, i18n),
      lmstudioConnection: createLmStudioConnectionModel(providerId, summary, i18n),
      webllmConnection: createWebLlmConnectionModel(
        providerId,
        summary,
        options,
        translationProvider?.webllmModelLoad ?? null,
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
      translationProvider: item.translationProvider,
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
      isActiveTranslationProvider: item.translationProvider?.isActive ?? false,
      selectable: selectionBlock.selectable,
      disabledReason: selectionBlock.disabledReason,
      hasTranslationProviderConfig: Boolean(item.translationProvider),
      hasAiConfig: Boolean(item.aiProvider),
    } satisfies ProviderWorkspaceCardModel;
  });

  return {
    activeProviderId:
      cards.find((card) => card.isActiveTranslationProvider)?.providerId ??
      cards[0]?.providerId ??
      "",
    cards,
    configItems,
  };
}

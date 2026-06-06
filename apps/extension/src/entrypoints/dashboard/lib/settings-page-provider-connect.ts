import type { AppSettingsSummary } from "./app-settings-summary";
import type { DashboardTranslator } from "./dashboard-i18n";
import type {
  TranslationProviderCardModel,
  TranslationProviderConfigFieldModel,
  ProviderWorkspaceConnectModel,
  ProviderWorkspaceTone,
} from "./settings-page-model-types";
import { isLocalServerProvider } from "./settings-page-local-server-connection";
import { getProviderStatusLabel, getProviderStatusTone } from "./status-display";

export function getProviderWorkspaceTone(
  translationProvider: TranslationProviderCardModel | null,
  aiProvider: AppSettingsSummary["ai"]["providers"][number] | null,
): ProviderWorkspaceTone {
  return getProviderStatusTone(translationProvider?.state ?? aiProvider?.healthStatus);
}

export function getProviderWorkspaceStatusLabel(
  translationProvider: TranslationProviderCardModel | null,
  aiProvider: AppSettingsSummary["ai"]["providers"][number] | null,
  i18n: DashboardTranslator,
): string {
  if (translationProvider) {
    return getProviderStatusLabel(translationProvider.state, i18n);
  }

  if (aiProvider) {
    return getProviderStatusLabel(aiProvider.healthStatus, i18n);
  }

  return i18n.t("provider.state.unknown");
}

function getTranslationApiKeyField(
  translationProvider: TranslationProviderCardModel | null,
): TranslationProviderConfigFieldModel | undefined {
  return translationProvider?.configFields.find((field) => field.key === "apiKeyRef");
}

function hasConfiguredTranslationApiKey(
  translationProvider: TranslationProviderCardModel | null,
): boolean {
  return Boolean(String(getTranslationApiKeyField(translationProvider)?.value ?? "").trim());
}

function hasConfigurableEndpoint(
  translationProvider: TranslationProviderCardModel | null,
): boolean {
  return Boolean(
    translationProvider?.configFields.some(
      (field) => field.key === "baseUrl" || field.key === "model",
    ),
  );
}

function hasWebLlmRuntimeConnection(
  runtimeState: AppSettingsSummary["runtime"]["webllmRuntimeState"],
): boolean {
  return Boolean(
    runtimeState &&
    runtimeState.state !== "unsupported" &&
    runtimeState.host === "offscreen" &&
    runtimeState.hostCheckedAt,
  );
}

function hasWasmNmtRuntimeConnection(
  runtimeState: AppSettingsSummary["runtime"]["wasmNmtRuntimeState"],
): boolean {
  if (!runtimeState || runtimeState.state === "unsupported") {
    return false;
  }

  return (
    runtimeState.supportedLanguagePairs.length > 0 ||
    runtimeState.cachedLanguagePairs.length > 0 ||
    (runtimeState.loadedLanguagePairs?.length ?? 0) > 0 ||
    runtimeState.state === "checking" ||
    runtimeState.state === "downloading" ||
    runtimeState.state === "initializing" ||
    runtimeState.state === "warming-up" ||
    runtimeState.state === "ready"
  );
}

export function hasRuntimeConnection(providerId: string, summary: AppSettingsSummary): boolean {
  if (providerId === "webllm") {
    return hasWebLlmRuntimeConnection(summary.runtime.webllmRuntimeState);
  }

  if (providerId === "wasm-nmt") {
    return hasWasmNmtRuntimeConnection(summary.runtime.wasmNmtRuntimeState);
  }

  return false;
}

export function createProviderWorkspaceConnectModel(input: {
  providerId: string;
  label: string;
  translationProvider: TranslationProviderCardModel | null;
  aiProvider: AppSettingsSummary["ai"]["providers"][number] | null;
  runtimeConnected: boolean;
  localServerConnected: boolean;
  i18n: DashboardTranslator;
}): ProviderWorkspaceConnectModel {
  const translationApiKeyField = getTranslationApiKeyField(input.translationProvider);
  const translationApiKeyValue = String(translationApiKeyField?.value ?? "");

  if (
    isLocalServerProvider(input.providerId) &&
    hasConfigurableEndpoint(input.translationProvider)
  ) {
    return {
      kind: "local-server",
      title: input.i18n.t("settings.provider.connect.localServer.title", { label: input.label }),
      description: input.i18n.t("settings.provider.connect.localServer.description", {
        label: input.label,
      }),
      primaryLabel: input.i18n.t("settings.provider.connect.localServer.primary"),
      hasCredential: input.localServerConnected,
    };
  }

  if (input.aiProvider?.transport === "http-api") {
    const credential = input.aiProvider.credential;
    const supportsOAuth = input.aiProvider.id === "openai";
    return {
      kind: "ai-api-key",
      title: input.i18n.t("settings.provider.connect.localServer.title", { label: input.label }),
      description: supportsOAuth
        ? input.i18n.t("settings.provider.connect.ai.description.oauth", { label: input.label })
        : input.i18n.t("settings.provider.connect.ai.description", { label: input.label }),
      primaryLabel: supportsOAuth
        ? input.i18n.t("settings.provider.connect.openAi")
        : input.i18n.t("settings.provider.connect.continue"),
      hasCredential: credential.hasApiKey || credential.hasOAuth,
      hasOAuthCredential: credential.hasOAuth,
      authMode: credential.authMode,
      oauthExpiresAt: credential.oauthExpiresAt,
      credentialMasked: credential.apiKeyMasked,
    };
  }

  if (translationApiKeyField) {
    return {
      kind: "translation-api-key",
      title: input.i18n.t("settings.provider.connect.localServer.title", { label: input.label }),
      description: input.i18n.t("settings.provider.connect.translation.description", {
        label: input.label,
      }),
      primaryLabel: input.i18n.t("settings.provider.connect.continue"),
      hasCredential: Boolean(translationApiKeyValue.trim()),
      translationApiKeyValue,
    };
  }

  if (input.translationProvider?.webllmModelLoad || input.translationProvider?.wasmNmtModelLoad) {
    return {
      kind: "runtime",
      title: input.i18n.t("settings.provider.connect.localServer.title", { label: input.label }),
      description: input.i18n.t("settings.provider.connect.runtime.description", {
        label: input.label,
      }),
      primaryLabel: input.i18n.t("provider.connection.connect"),
      hasCredential: input.runtimeConnected,
    };
  }

  if (hasConfigurableEndpoint(input.translationProvider)) {
    return {
      kind: "endpoint",
      title: input.i18n.t("settings.provider.connect.localServer.title", { label: input.label }),
      description: input.i18n.t("settings.provider.connect.endpoint.description", {
        label: input.label,
      }),
      primaryLabel: input.i18n.t("settings.provider.connect.continue"),
      hasCredential: input.localServerConnected || input.translationProvider?.state === "ready",
    };
  }

  return {
    kind: "none",
    title: input.label,
    description: input.i18n.t("settings.provider.connect.none.description", {
      label: input.label,
    }),
    primaryLabel: input.i18n.t("settings.provider.connect.continue"),
    hasCredential: true,
  };
}

export function isProviderConnected(input: {
  translationProvider: TranslationProviderCardModel | null;
  aiProvider: AppSettingsSummary["ai"]["providers"][number] | null;
  connect: ProviderWorkspaceConnectModel;
}): boolean {
  if (input.connect.kind === "none") {
    return true;
  }

  if (input.connect.kind === "ai-api-key") {
    return Boolean(input.aiProvider?.credential.hasApiKey || input.aiProvider?.credential.hasOAuth);
  }

  if (input.connect.kind === "translation-api-key") {
    return hasConfiguredTranslationApiKey(input.translationProvider);
  }

  if (input.connect.kind === "runtime") {
    return input.connect.hasCredential;
  }

  if (input.connect.kind === "local-server") {
    return input.connect.hasCredential;
  }

  if (input.connect.kind === "endpoint") {
    return input.connect.hasCredential;
  }

  return input.translationProvider?.state === "ready" || input.aiProvider?.healthStatus === "ready";
}

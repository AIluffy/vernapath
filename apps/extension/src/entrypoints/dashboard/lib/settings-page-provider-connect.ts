import type { AppSettingsSummary } from "./app-settings-summary";
import type { DashboardTranslator } from "./dashboard-i18n";
import type {
  FallbackProviderCardModel,
  FallbackProviderConfigFieldModel,
  ProviderWorkspaceConnectModel,
  ProviderWorkspaceTone,
} from "./settings-page-model-types";
import { isLocalServerProvider } from "./settings-page-local-server-connection";

export function getProviderWorkspaceTone(
  fallbackProvider: FallbackProviderCardModel | null,
  aiProvider: AppSettingsSummary["ai"]["providers"][number] | null,
): ProviderWorkspaceTone {
  if (fallbackProvider?.state === "ready" || aiProvider?.healthStatus === "ready") {
    return "success";
  }

  if (
    fallbackProvider?.state === "checking" ||
    fallbackProvider?.state === "initializing" ||
    fallbackProvider?.state === "download-required" ||
    aiProvider?.healthStatus === "checking"
  ) {
    return "accent";
  }

  return "neutral";
}

export function getProviderWorkspaceStatusLabel(
  fallbackProvider: FallbackProviderCardModel | null,
  aiProvider: AppSettingsSummary["ai"]["providers"][number] | null,
  i18n: DashboardTranslator,
): string {
  if (fallbackProvider) {
    return i18n.statusLabel(fallbackProvider.state);
  }

  if (aiProvider) {
    return i18n.statusLabel(aiProvider.healthStatus);
  }

  return i18n.t("provider.state.unknown");
}

function getFallbackApiKeyField(
  fallbackProvider: FallbackProviderCardModel | null,
): FallbackProviderConfigFieldModel | undefined {
  return fallbackProvider?.configFields.find((field) => field.key === "apiKeyRef");
}

function hasConfiguredFallbackApiKey(fallbackProvider: FallbackProviderCardModel | null): boolean {
  return Boolean(String(getFallbackApiKeyField(fallbackProvider)?.value ?? "").trim());
}

function hasConfigurableEndpoint(fallbackProvider: FallbackProviderCardModel | null): boolean {
  return Boolean(
    fallbackProvider?.configFields.some(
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
  fallbackProvider: FallbackProviderCardModel | null;
  aiProvider: AppSettingsSummary["ai"]["providers"][number] | null;
  runtimeConnected: boolean;
  localServerConnected: boolean;
  i18n: DashboardTranslator;
}): ProviderWorkspaceConnectModel {
  const fallbackApiKeyField = getFallbackApiKeyField(input.fallbackProvider);
  const fallbackApiKeyValue = String(fallbackApiKeyField?.value ?? "");

  if (isLocalServerProvider(input.providerId) && hasConfigurableEndpoint(input.fallbackProvider)) {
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

  if (fallbackApiKeyField) {
    return {
      kind: "fallback-api-key",
      title: input.i18n.t("settings.provider.connect.localServer.title", { label: input.label }),
      description: input.i18n.t("settings.provider.connect.fallback.description", {
        label: input.label,
      }),
      primaryLabel: input.i18n.t("settings.provider.connect.continue"),
      hasCredential: Boolean(fallbackApiKeyValue.trim()),
      fallbackApiKeyValue,
    };
  }

  if (input.fallbackProvider?.webllmModelLoad || input.fallbackProvider?.wasmNmtModelLoad) {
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

  if (hasConfigurableEndpoint(input.fallbackProvider)) {
    return {
      kind: "endpoint",
      title: input.i18n.t("settings.provider.connect.localServer.title", { label: input.label }),
      description: input.i18n.t("settings.provider.connect.endpoint.description", {
        label: input.label,
      }),
      primaryLabel: input.i18n.t("settings.provider.connect.continue"),
      hasCredential: input.localServerConnected || input.fallbackProvider?.state === "ready",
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
  fallbackProvider: FallbackProviderCardModel | null;
  aiProvider: AppSettingsSummary["ai"]["providers"][number] | null;
  connect: ProviderWorkspaceConnectModel;
}): boolean {
  if (input.connect.kind === "none") {
    return true;
  }

  if (input.connect.kind === "ai-api-key") {
    return Boolean(input.aiProvider?.credential.hasApiKey || input.aiProvider?.credential.hasOAuth);
  }

  if (input.connect.kind === "fallback-api-key") {
    return hasConfiguredFallbackApiKey(input.fallbackProvider);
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

  return input.fallbackProvider?.state === "ready" || input.aiProvider?.healthStatus === "ready";
}

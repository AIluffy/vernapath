import type {
  TranslationProviderCardModel,
  ProviderWorkspaceCardModel,
  ProviderWorkspaceConfigItemModel,
} from "./settings-page-model";
import type { DashboardTranslator } from "./dashboard-i18n";
import { getRuntimeStatusLabel, getRuntimeStatusTone, type StatusTone } from "./status-display";

export type ProviderEngineCategory = "local" | "cloud";
export type ProviderDisplayFilter = "all" | "local" | "cloud" | "llm";
type ProviderDisplayStateKind =
  | "current_default"
  | "enabled"
  | "enableable"
  | "disconnected"
  | "needs_config"
  | "missing_model"
  | "checking"
  | "unavailable";
export type ProviderDisplayPrimaryAction =
  | "configure"
  | "set-default"
  | "enable"
  | "connect"
  | "download-model"
  | "view-reason"
  | null;
type ProviderDisplaySecondaryAction = "configure" | null;

export interface ProviderDisplayState {
  kind: ProviderDisplayStateKind;
  label: string;
  tone: ProviderWorkspaceCardModel["statusTone"];
  issueLabel: string;
  primaryAction: ProviderDisplayPrimaryAction;
  primaryActionLabel: string;
  primaryActionDisabled: boolean;
  secondaryAction: ProviderDisplaySecondaryAction;
  secondaryActionLabel: string;
}

function getRuntimeLoad(item: ProviderWorkspaceConfigItemModel | null) {
  return (
    item?.translationProvider?.webllmModelLoad ??
    item?.translationProvider?.wasmNmtModelLoad ??
    null
  );
}

function getProviderRawState(item: ProviderWorkspaceConfigItemModel | null): string {
  return item?.translationProvider?.state ?? item?.aiProvider?.healthStatus ?? "";
}

function isCheckingProviderState(state: string): boolean {
  return (
    state === "checking" ||
    state === "downloading" ||
    state === "initializing" ||
    state === "warming-up"
  );
}

function isUnavailableProviderState(state: string): boolean {
  return (
    state === "offline" ||
    state === "unsupported" ||
    state === "not-installed" ||
    state === "unavailable" ||
    state === "error"
  );
}

function isProviderEnabled(item: ProviderWorkspaceConfigItemModel | null): boolean {
  return item?.translationProvider?.isEnabled ?? item?.aiProvider?.enabled ?? false;
}

function hasRequiredConfigMissing(item: ProviderWorkspaceConfigItemModel | null): boolean {
  return Boolean(
    item?.translationProvider?.configFields.some(
      (field) => field.required && !String(field.value ?? "").trim(),
    ),
  );
}

function createProviderDisplayState(
  input: {
    kind: ProviderDisplayStateKind;
    labelKey: Parameters<DashboardTranslator["t"]>[0];
    tone: ProviderWorkspaceCardModel["statusTone"];
    issueLabel?: string;
    primaryAction: ProviderDisplayPrimaryAction;
    primaryActionLabelKey?: Parameters<DashboardTranslator["t"]>[0];
    primaryActionDisabled?: boolean;
    secondaryAction?: ProviderDisplaySecondaryAction;
  },
  i18n: DashboardTranslator,
): ProviderDisplayState {
  return {
    kind: input.kind,
    label: i18n.t(input.labelKey),
    tone: input.tone,
    issueLabel: input.issueLabel ?? "",
    primaryAction: input.primaryAction,
    primaryActionLabel: input.primaryActionLabelKey ? i18n.t(input.primaryActionLabelKey) : "",
    primaryActionDisabled: input.primaryActionDisabled ?? false,
    secondaryAction: input.secondaryAction ?? "configure",
    secondaryActionLabel: input.secondaryAction === null ? "" : i18n.t("settings.provider.manage"),
  };
}

function getProviderIssueLabel(input: {
  card: ProviderWorkspaceCardModel;
  item: ProviderWorkspaceConfigItemModel | null;
  i18n: DashboardTranslator;
}): string {
  const runtimeLoad = getRuntimeLoad(input.item);
  if (runtimeLoad?.action && input.item?.translationProvider?.id === "wasm-nmt") {
    return input.i18n.t("settings.provider.issue.languagePackNotDownloaded");
  }

  if (runtimeLoad?.action && input.item?.translationProvider?.id === "webllm") {
    return input.i18n.t("settings.provider.issue.browserModelNotReady");
  }

  if (!input.card.connected && input.card.connectKind !== "none") {
    return input.i18n.t("settings.provider.issue.needsConnection");
  }

  if (input.card.disabledReason || !input.card.selectable) {
    return input.i18n.t("settings.provider.issue.unavailable");
  }

  return "";
}

function needsProviderConnection(card: ProviderWorkspaceCardModel): boolean {
  return !card.connected && card.connectKind !== "none";
}

export function getProviderDisplayState(input: {
  card: ProviderWorkspaceCardModel;
  item: ProviderWorkspaceConfigItemModel | null;
  i18n: DashboardTranslator;
}): ProviderDisplayState {
  const runtimeLoad = getRuntimeLoad(input.item);
  const rawState = getProviderRawState(input.item);
  const issueLabel = getProviderIssueLabel(input);

  if (runtimeLoad?.busy) {
    return createProviderDisplayState(
      {
        kind: "checking",
        labelKey: "settings.provider.state.checking",
        tone: "accent",
        primaryAction: "download-model",
        primaryActionLabelKey: "settings.provider.state.checking",
        primaryActionDisabled: true,
      },
      input.i18n,
    );
  }

  if (input.card.isActiveTranslationProvider) {
    return createProviderDisplayState(
      {
        kind: "current_default",
        labelKey: "settings.provider.state.currentDefault",
        tone: "success",
        issueLabel,
        primaryAction: "configure",
        primaryActionLabelKey: "settings.provider.manage",
        secondaryAction: null,
      },
      input.i18n,
    );
  }

  if (runtimeLoad?.action || rawState === "download-required") {
    return createProviderDisplayState(
      {
        kind: "missing_model",
        labelKey: "settings.provider.state.missingModel",
        tone: "warning",
        issueLabel,
        primaryAction: "download-model",
        primaryActionLabelKey: "settings.provider.downloadModel",
      },
      input.i18n,
    );
  }

  if (input.card.disabledReason || !input.card.selectable || isUnavailableProviderState(rawState)) {
    return createProviderDisplayState(
      {
        kind: "unavailable",
        labelKey: "settings.provider.state.unavailable",
        tone: "danger",
        issueLabel: issueLabel || input.i18n.t("settings.provider.issue.unavailable"),
        primaryAction: "view-reason",
        primaryActionLabelKey: "settings.provider.viewReason",
      },
      input.i18n,
    );
  }

  if (needsProviderConnection(input.card)) {
    return createProviderDisplayState(
      {
        kind: "disconnected",
        labelKey: "settings.provider.state.disconnected",
        tone: "warning",
        issueLabel,
        primaryAction: "connect",
        primaryActionLabelKey: "provider.connection.connect",
      },
      input.i18n,
    );
  }

  if (isCheckingProviderState(rawState)) {
    return createProviderDisplayState(
      {
        kind: "checking",
        labelKey: "settings.provider.state.checking",
        tone: "accent",
        primaryAction: "download-model",
        primaryActionLabelKey: "settings.provider.state.checking",
        primaryActionDisabled: true,
      },
      input.i18n,
    );
  }

  if (hasRequiredConfigMissing(input.item)) {
    return createProviderDisplayState(
      {
        kind: "needs_config",
        labelKey: "settings.provider.state.needsConfig",
        tone: "warning",
        issueLabel: input.i18n.t("settings.provider.issue.needsConfig"),
        primaryAction: "configure",
        primaryActionLabelKey: "settings.provider.manage",
        secondaryAction: null,
      },
      input.i18n,
    );
  }

  if (isProviderEnabled(input.item)) {
    return createProviderDisplayState(
      {
        kind: "enabled",
        labelKey: "settings.provider.state.enabled",
        tone: "success",
        primaryAction: "set-default",
        primaryActionLabelKey: "settings.provider.setDefault",
      },
      input.i18n,
    );
  }

  return createProviderDisplayState(
    {
      kind: "enableable",
      labelKey: "settings.provider.state.enableable",
      tone: "neutral",
      primaryAction: "enable",
      primaryActionLabelKey: "settings.provider.enable",
    },
    input.i18n,
  );
}

export function getProviderTypeLabel(
  item: ProviderWorkspaceConfigItemModel | null,
  i18n: DashboardTranslator,
  options: { hasTranslationProviderConfig?: boolean } = {},
): string {
  const translationProvider = item?.translationProvider;

  if (translationProvider?.id === "webllm") {
    return i18n.t("settings.provider.localWebGpu");
  }

  if (translationProvider?.id === "wasm-nmt") {
    return i18n.t("settings.provider.localWasm");
  }

  if (translationProvider?.groupId === "local-llm") {
    return i18n.t("settings.provider.localServerHttp");
  }

  if (translationProvider?.groupId === "remote-llm") {
    return i18n.t("settings.provider.cloudLlmHttp");
  }

  if (translationProvider?.isRemote) {
    return i18n.t("settings.provider.cloudApi");
  }

  if (item?.aiProvider) {
    return item.aiProvider.transport === "http-api"
      ? i18n.t("settings.provider.cloudModelHttp")
      : i18n.t("settings.provider.localModelRuntime");
  }

  return translationProvider || options.hasTranslationProviderConfig
    ? i18n.t("settings.provider.translationProvider")
    : i18n.t("settings.provider.generic");
}

export function getProviderModelSummary(
  item: ProviderWorkspaceConfigItemModel | null,
  i18n: DashboardTranslator,
): string {
  const model = item?.translationProvider?.model || item?.aiProvider?.defaultModel || "";

  return i18n.t("settings.provider.modelSummary", {
    model: model || i18n.t("settings.provider.notConfigured"),
  });
}

export function getProviderDisplayDescription(
  providerId: string,
  i18n: DashboardTranslator,
): string {
  const descriptionKeys: Partial<Record<string, Parameters<DashboardTranslator["t"]>[0]>> = {
    "302-ai": "settings.provider.description.302ai",
    "302ai": "settings.provider.description.302ai",
    deepl: "settings.provider.description.deepl",
    "google-translate-free": "settings.provider.description.googleTranslateFree",
    libretranslate: "settings.provider.description.libretranslate",
    lmstudio: "settings.provider.description.lmstudio",
    "microsoft-edge-free": "settings.provider.description.microsoftEdgeFree",
    "microsoft-translator": "settings.provider.description.microsoftTranslator",
    ollama: "settings.provider.description.ollama",
    "wasm-nmt": "settings.provider.description.wasmNmt",
    webllm: "settings.provider.description.webllm",
  };
  const descriptionKey = descriptionKeys[providerId];

  return descriptionKey ? i18n.t(descriptionKey) : i18n.t("settings.provider.description.generic");
}

export function getProviderCategory(input: {
  item: ProviderWorkspaceConfigItemModel | null;
}): ProviderEngineCategory {
  const translationProvider = input.item?.translationProvider;
  const groupId = translationProvider?.groupId ?? "";

  if (translationProvider?.id === "webllm" || translationProvider?.id === "wasm-nmt") {
    return "local";
  }

  if (groupId.startsWith("local") || (translationProvider && !translationProvider.isRemote)) {
    return "local";
  }

  if (input.item?.aiProvider && input.item.aiProvider.transport !== "http-api") {
    return "local";
  }

  return "cloud";
}

export function matchesProviderFilter(input: {
  filter: ProviderDisplayFilter;
  item: ProviderWorkspaceConfigItemModel | null;
}): boolean {
  if (input.filter === "all") {
    return true;
  }

  const translationProvider = input.item?.translationProvider;
  const groupId = translationProvider?.groupId ?? "";

  if (input.filter === "local") {
    return (
      Boolean(translationProvider && !translationProvider.isRemote) || groupId.startsWith("local")
    );
  }

  if (input.filter === "cloud") {
    return (
      Boolean(translationProvider?.isRemote) || input.item?.aiProvider?.transport === "http-api"
    );
  }

  return (
    groupId.includes("llm") ||
    translationProvider?.id === "webllm" ||
    Boolean(input.item?.aiProvider)
  );
}

export function getProviderEnabledLabel(
  item: ProviderWorkspaceConfigItemModel,
  i18n: DashboardTranslator,
): string {
  const enabled = item.translationProvider?.isEnabled ?? item.aiProvider?.enabled ?? true;
  if (item.translationProvider?.isActive) {
    return i18n.t("settings.provider.state.currentDefault");
  }

  return enabled
    ? i18n.t("settings.provider.state.enabled")
    : i18n.t("settings.provider.state.enableable");
}

export function getProviderEnabledTone(item: ProviderWorkspaceConfigItemModel): StatusTone {
  const enabled = item.translationProvider?.isEnabled ?? item.aiProvider?.enabled ?? true;
  return enabled ? "success" : "neutral";
}

export function getProviderStatusDisplayLabel(
  item: ProviderWorkspaceConfigItemModel,
  i18n: DashboardTranslator,
): string {
  const state = item.translationProvider?.state ?? item.aiProvider?.healthStatus ?? "";
  if (state === "disabled") {
    return getProviderEnabledLabel(item, i18n);
  }

  if (state === "download-required") {
    return i18n.t("settings.provider.state.missingModel");
  }

  if (isCheckingProviderState(state)) {
    return i18n.t("settings.provider.state.checking");
  }

  if (isUnavailableProviderState(state)) {
    return i18n.t("settings.provider.state.unavailable");
  }

  return item.statusLabel;
}

export function getProviderModelStatusLabel(
  item: ProviderWorkspaceConfigItemModel,
  i18n: DashboardTranslator,
): string {
  const runtimeLoad = getRuntimeLoad(item);
  if (runtimeLoad) {
    return getRuntimeStatusLabel(runtimeLoad.status, i18n);
  }

  return (
    item.translationProvider?.model ??
    item.aiProvider?.defaultModel ??
    i18n.t("settings.provider.notConfigured")
  );
}

export function getProviderModelStatusTone(item: ProviderWorkspaceConfigItemModel): StatusTone {
  const runtimeLoad = getRuntimeLoad(item);
  if (runtimeLoad) {
    return getRuntimeStatusTone(runtimeLoad.status);
  }

  return item.translationProvider?.model || item.aiProvider?.defaultModel ? "success" : "neutral";
}

export function getProviderRuntimeLocationLabel(
  item: ProviderWorkspaceConfigItemModel,
  i18n: DashboardTranslator,
): string {
  if (item.translationProvider?.id === "webllm" || item.translationProvider?.id === "wasm-nmt") {
    return i18n.t("settings.provider.runtimeLocation.browserLocal");
  }

  if (
    item.translationProvider?.groupId === "local-llm" ||
    item.ollamaConnection ||
    item.lmstudioConnection
  ) {
    return i18n.t("settings.provider.runtimeLocation.localService");
  }

  return i18n.t("settings.provider.runtimeLocation.cloudService");
}

export function getProviderNetworkRequirementLabel(
  item: ProviderWorkspaceConfigItemModel,
  i18n: DashboardTranslator,
): string {
  if (item.translationProvider?.id === "webllm" || item.translationProvider?.id === "wasm-nmt") {
    return i18n.t("settings.provider.network.notRequired");
  }

  if (
    item.translationProvider?.groupId === "local-llm" ||
    item.ollamaConnection ||
    item.lmstudioConnection
  ) {
    return i18n.t("settings.provider.network.localOnly");
  }

  return i18n.t("settings.provider.network.required");
}

export function getProviderEngineTypeSummary(
  item: ProviderWorkspaceConfigItemModel,
  i18n: DashboardTranslator,
): string {
  if (item.translationProvider?.id === "wasm-nmt") {
    return i18n.t("settings.provider.engineType.wasm");
  }

  if (item.translationProvider?.id === "webllm") {
    return i18n.t("settings.provider.engineType.browserLlm");
  }

  if (item.translationProvider?.groupId === "local-llm" || item.aiProvider) {
    return i18n.t("settings.provider.engineType.llm");
  }

  if (item.translationProvider?.isRemote) {
    return i18n.t("settings.provider.engineType.cloud");
  }

  return getProviderTypeLabel(item, i18n);
}

export function formatProviderLanguagePair(pairLabel: string, i18n: DashboardTranslator): string {
  const parts = pairLabel.split(/\s*(?:->|→)\s*/);
  if (parts.length !== 2) {
    return pairLabel;
  }

  return `${i18n.languageLabel(parts[0])} → ${i18n.languageLabel(parts[1])}`;
}

export function getProviderLanguagePackageLabel(
  item: ProviderWorkspaceConfigItemModel,
  i18n: DashboardTranslator,
): string {
  const wasmLoad = item.translationProvider?.wasmNmtModelLoad;
  if (wasmLoad) {
    return formatProviderLanguagePair(wasmLoad.pairLabel, i18n);
  }

  return i18n.t("settings.provider.notConfigured");
}

export function getProviderFieldLabel(
  fieldKey: string,
  fallbackLabel: string,
  i18n: DashboardTranslator,
): string {
  if (fieldKey === "loadPolicy") {
    return i18n.t("settings.provider.loadPolicy.title");
  }

  if (fieldKey === "registryUrl") {
    return i18n.t("settings.provider.registryUrl.title");
  }

  return fallbackLabel;
}

export function getProviderFieldHint(
  fieldKey: string,
  fallbackHint: string,
  i18n: DashboardTranslator,
): string {
  if (fieldKey === "loadPolicy") {
    return i18n.t("settings.provider.loadPolicy.description");
  }

  if (fieldKey === "registryUrl") {
    return i18n.t("settings.provider.registryUrl.description");
  }

  return fallbackHint;
}

export function getProviderSelectOptionLabel(
  value: string,
  fallbackLabel: string,
  i18n: DashboardTranslator,
): string {
  if (value === "manual") {
    return i18n.t("settings.provider.loadPolicy.manual");
  }

  if (value === "on-select") {
    return i18n.t("settings.provider.loadPolicy.onSelect");
  }

  if (value === "eager") {
    return i18n.t("settings.provider.loadPolicy.eager");
  }

  return fallbackLabel;
}

export function getProviderRuntimeActionLabel(label: string, i18n: DashboardTranslator): string {
  return label === "Download language pair" || label === "Download model"
    ? i18n.t("settings.provider.downloadModel")
    : label;
}

export function getProviderRuntimeStatusLabel(
  provider: TranslationProviderCardModel,
  i18n: DashboardTranslator,
): string {
  const runtimeLoad = provider.webllmModelLoad ?? provider.wasmNmtModelLoad;
  return runtimeLoad ? getRuntimeStatusLabel(runtimeLoad.status, i18n) : provider.actionLabel;
}

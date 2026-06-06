import type { SearchableSelectOption } from "../components/controls/SearchableSelect.types";
import type { AppSettingsSummary } from "./app-settings-summary";
import type { DashboardMessageKey, DashboardTranslator } from "./dashboard-i18n";
import { formatRuntimeError } from "./error-display";
import type { ErrorDisplaySource } from "./error-display";
import type { StatusTone } from "./status-display";
import type { TranslationProviderId } from "~/lib/domains/translation/providers/registry";
import { getFallbackProviderConfig } from "~/lib/domains/translation/selection";
import type {
  BasicSettingsModel,
  CacheExperimentalModel,
  DiagnosticsCheckItemModel,
  DiagnosticsHealthState,
  DiagnosticsIssueModel,
  DiagnosticsLogItemModel,
  DiagnosticsSettingsModel,
  GeneralSettingsModel,
  LanguageBehaviorModel,
  ProvidersExperimentalModel,
} from "./settings-page-model-types";

interface ProviderCollections {
  systemProviders: AppSettingsSummary["providers"];
  managedProviders: AppSettingsSummary["providers"];
  selectedFallbackProvider: AppSettingsSummary["providers"][number] | null;
}

function isLocalTranslationEngine(provider: AppSettingsSummary["providers"][number]): boolean {
  return provider.kind === "provider" && provider.isRemote !== true;
}

function isRemoteTranslationEngine(provider: AppSettingsSummary["providers"][number]): boolean {
  return provider.kind === "provider" && provider.isRemote === true;
}

export function createProviderCollections(summary: AppSettingsSummary): ProviderCollections {
  const systemProviders = summary.providers.filter((provider) => provider.kind === "system");
  const managedProviders = summary.providers.filter((provider) => provider.kind === "provider");
  const selectedFallbackProvider =
    managedProviders.find(
      (provider) =>
        provider.id === summary.settings.fallbackTranslation.selection.selectedProviderId,
    ) ?? null;

  return {
    systemProviders,
    managedProviders,
    selectedFallbackProvider,
  };
}

export function createFallbackProviderOptions(
  managedProviders: AppSettingsSummary["providers"],
): SearchableSelectOption[] {
  return managedProviders.map((provider) => ({
    value: provider.id as TranslationProviderId,
    label: provider.name,
    keywords: [provider.role, provider.providerClass, ...provider.badges],
  }));
}

export function createBasicSettingsModel(
  summary: AppSettingsSummary,
  sourceLanguageOptions: Array<{ code: string; label: string }>,
  targetLanguageOptions: Array<{ code: string; label: string }>,
  i18n: DashboardTranslator,
): BasicSettingsModel {
  const selectedProviderId = summary.settings.fallbackTranslation.selection.selectedProviderId;
  const managedProviders = summary.providers.filter((provider) => provider.kind === "provider");
  const selectedProvider =
    managedProviders.find((provider) => provider.id === selectedProviderId) ?? null;
  const selectedProviderIsRemote = selectedProvider?.isRemote === true;
  const localTranslationEngine =
    managedProviders.find(
      (provider) => provider.id === selectedProviderId && isLocalTranslationEngine(provider),
    ) ?? managedProviders.find(isLocalTranslationEngine);
  const remoteTranslationEngine =
    managedProviders.find(
      (provider) => provider.id === selectedProviderId && isRemoteTranslationEngine(provider),
    ) ?? managedProviders.find(isRemoteTranslationEngine);

  return {
    language: {
      defaultTargetLanguage: summary.settings.defaultTargetLanguage,
      sourceLanguage: summary.settings.sourceLanguage,
      targetLanguageOptions,
      sourceLanguageOptions,
    },
    behavior: {
      offerSwitchWhenSiteSupportsTargetLanguage:
        summary.settings.defaultPageBehavior !== "manual-only",
      useSiteLanguageWhenAvailable: summary.settings.nativeFirst,
    },
    privacy: {
      preferLocalTranslation: !selectedProviderIsRemote,
      askBeforeUsingRemoteProviders: !summary.settings.autoFallback,
      selectedTranslationEngineLabel:
        selectedProvider?.name ??
        summary.fallbackProviderDefinition?.name ??
        i18n.t("settings.provider.notSelected"),
      localTranslationEngineId:
        (localTranslationEngine?.id as TranslationProviderId | undefined) ?? null,
      remoteTranslationEngineId:
        (remoteTranslationEngine?.id as TranslationProviderId | undefined) ?? null,
    },
  };
}

export function createGeneralSettingsModel(
  summary: AppSettingsSummary,
  languageOptions: Array<{ code: string; label: string }>,
  themeOptions: SearchableSelectOption[],
  startupBehaviorOptions: SearchableSelectOption[],
): GeneralSettingsModel {
  return {
    defaultTargetLanguage: summary.settings.defaultTargetLanguage,
    themePreference: summary.settings.themePreference,
    startupMode: summary.settings.startupMode,
    nativeFirst: summary.settings.nativeFirst,
    autoSwitchToDefaultLanguage: summary.settings.autoSwitchToDefaultLanguage,
    themeOptions,
    startupBehaviorOptions,
    languageOptions,
  };
}

export function createLanguageBehaviorModel(
  summary: AppSettingsSummary,
  sourceLanguageOptions: Array<{ code: string; label: string }>,
  defaultPageBehaviorOptions: SearchableSelectOption[],
  detectionOptions: SearchableSelectOption[],
  normalizationOptions: SearchableSelectOption[],
): LanguageBehaviorModel {
  return {
    sourceLanguage: summary.settings.sourceLanguage,
    defaultPageBehavior: summary.settings.defaultPageBehavior,
    detectionStrictness: summary.settings.detectionStrictness,
    localeNormalizationStrategy: summary.settings.localeNormalizationStrategy,
    minConfidenceForSkippingLlm: summary.settings.minConfidenceForSkippingLlm,
    llmRecipeAssistEnabled: summary.settings.llmRecipeAssistEnabled,
    sourceLanguageOptions,
    defaultPageBehaviorOptions,
    detectionOptions,
    normalizationOptions,
  };
}

export function createDiagnosticsSettingsModel(
  summary: AppSettingsSummary,
  i18n: DashboardTranslator,
): DiagnosticsSettingsModel {
  const checks = createDiagnosticsChecks(summary, i18n);
  const issues = createDiagnosticsIssues(summary, i18n);
  const healthState = getDiagnosticsHealthState(issues, checks);

  return {
    health: {
      state: healthState,
      statusLabel: getDiagnosticsHealthLabel(healthState, i18n),
      issueCount: issues.length,
      issueLabel: i18n.t(
        issues.length === 1
          ? "settings.diagnostics.health.issueCount.one"
          : "settings.diagnostics.health.issueCount.many",
        { count: issues.length },
      ),
      checks,
      issues,
      recentLogs: createDiagnosticsLogs(summary, i18n),
    },
    debug: summary.settings.debug,
    diagnosticsEnabled: summary.settings.diagnosticsEnabled,
    performanceTracingEnabled: summary.settings.performanceTracingEnabled,
    maxRecentLogs: summary.settings.maxRecentLogs,
  };
}

function getDiagnosticsHealthState(
  issues: DiagnosticsIssueModel[],
  checks: DiagnosticsCheckItemModel[],
): DiagnosticsHealthState {
  if (issues.length > 0 || checks.some((check) => check.statusTone === "danger")) {
    return "issue";
  }

  if (checks.some((check) => check.statusTone === "accent")) {
    return "checking";
  }

  return "ok";
}

function getDiagnosticsHealthLabel(
  state: DiagnosticsHealthState,
  i18n: DashboardTranslator,
): string {
  if (state === "issue") {
    return i18n.t("settings.diagnostics.health.status.issue");
  }

  if (state === "checking") {
    return i18n.t("settings.diagnostics.health.status.checking");
  }

  return i18n.t("settings.diagnostics.health.status.ok");
}

function createDiagnosticsChecks(
  summary: AppSettingsSummary,
  i18n: DashboardTranslator,
): DiagnosticsCheckItemModel[] {
  const diagnostics = summary.diagnostics;
  const permissionStatus = diagnostics.runtimeSummary.permissionStatus;
  const pageUrl = diagnostics.runtimeSummary.currentPageUrl;
  const providerIssues = diagnostics.providerSummary.filter((provider) =>
    isProblemProviderState(provider.state),
  );
  const registryIssue = findModelRegistryIssue(summary, i18n);
  const localRuntimeIssues = diagnostics.providerSummary.filter(
    (provider) =>
      /local|ollama|lm studio|webllm|wasm/i.test(
        `${provider.name} ${provider.providerClass} ${provider.readinessSentence}`,
      ) && isProblemProviderState(provider.state),
  );

  return [
    {
      id: "permissions",
      title: i18n.t("settings.diagnostics.check.permissions.title"),
      description: permissionStatus,
      ...getCheckStatus(permissionStatus === "Ready", i18n),
    },
    {
      id: "current-page",
      title: i18n.t("settings.diagnostics.check.currentPage.title"),
      description:
        pageUrl && pageUrl !== "Unavailable"
          ? pageUrl
          : i18n.t("settings.diagnostics.check.currentPage.unavailable"),
      ...getCheckStatus(Boolean(pageUrl && pageUrl !== "Unavailable"), i18n),
    },
    {
      id: "providers",
      title: i18n.t("settings.diagnostics.check.providers.title"),
      description:
        providerIssues.length > 0
          ? i18n.t("settings.diagnostics.check.providers.issue", {
              count: providerIssues.length,
            })
          : i18n.t("settings.diagnostics.check.providers.ok"),
      ...getCheckStatus(providerIssues.length === 0, i18n),
    },
    {
      id: "model-registry",
      title: i18n.t("settings.diagnostics.check.registry.title"),
      description: registryIssue?.description ?? i18n.t("settings.diagnostics.check.registry.ok"),
      ...getCheckStatus(!registryIssue, i18n),
      actionLabel: registryIssue ? i18n.t("settings.diagnostics.action.viewDetails") : undefined,
      detail: registryIssue?.detail,
    },
    {
      id: "cache",
      title: i18n.t("settings.diagnostics.check.cache.title"),
      description:
        diagnostics.cacheStats.length > 0
          ? diagnostics.cacheStats.map((item) => `${item.key}: ${item.value}`).join(" · ")
          : i18n.t("settings.diagnostics.check.cache.unavailable"),
      ...getCheckStatus(diagnostics.cacheStats.length > 0, i18n),
    },
    {
      id: "local-runtime",
      title: i18n.t("settings.diagnostics.check.localRuntime.title"),
      description:
        localRuntimeIssues.length > 0
          ? i18n.t("settings.diagnostics.check.localRuntime.issue", {
              count: localRuntimeIssues.length,
            })
          : i18n.t("settings.diagnostics.check.localRuntime.ok"),
      ...getCheckStatus(localRuntimeIssues.length === 0, i18n),
    },
  ];
}

function isProblemProviderState(state: string): boolean {
  return ["error", "unsupported", "download-required", "not-installed"].includes(state);
}

function getCheckStatus(
  ok: boolean,
  i18n: DashboardTranslator,
): { statusLabel: string; statusTone: StatusTone } {
  return ok
    ? { statusLabel: i18n.t("settings.diagnostics.status.ok"), statusTone: "success" }
    : { statusLabel: i18n.t("settings.diagnostics.status.issue"), statusTone: "danger" };
}

function createDiagnosticsIssues(
  summary: AppSettingsSummary,
  i18n: DashboardTranslator,
): DiagnosticsIssueModel[] {
  const checklistIssues = summary.runtime.releaseChecklist
    .filter((item) => item.status === "blocked" || item.status === "needs-review")
    .map((item) => ({
      id: item.id,
      title: getChecklistTitle(item.id, item.title, i18n),
      description: getChecklistDescription(item.id, item.detail || item.description, i18n),
      statusLabel:
        item.status === "blocked"
          ? i18n.t("settings.diagnostics.status.issue")
          : i18n.t("settings.diagnostics.status.review"),
      statusTone: item.status === "blocked" ? ("danger" as const) : ("warning" as const),
      primaryActionLabel: i18n.t("settings.diagnostics.action.viewDetails"),
      detail: item.detail,
    }));

  const logIssues = summary.diagnostics.recentErrors.map((log) => {
    const formatted = formatRuntimeError(log.message, i18n, getRuntimeErrorSource(log));
    return {
      id: log.id,
      title: formatted.title,
      description: formatted.description,
      statusLabel: i18n.t("settings.diagnostics.status.issue"),
      statusTone: "danger" as const,
      primaryActionLabel: i18n.t("settings.diagnostics.action.viewDetails"),
      detail: `${log.scope}: ${log.message}`,
    };
  });

  return [...checklistIssues, ...logIssues];
}

function createDiagnosticsLogs(
  summary: AppSettingsSummary,
  i18n: DashboardTranslator,
): DiagnosticsLogItemModel[] {
  return summary.diagnostics.recentErrors.slice(0, summary.settings.maxRecentLogs).map((log) => {
    const formatted = formatRuntimeError(log.message, i18n, getRuntimeErrorSource(log));
    return {
      id: log.id,
      title: formatted.title,
      description: formatted.description,
      level: log.level,
      createdAt: log.createdAt,
      detail: `${log.scope}: ${log.message}`,
    };
  });
}

function findModelRegistryIssue(
  summary: AppSettingsSummary,
  i18n: DashboardTranslator,
): { description: string; detail: string } | null {
  const registryLog = summary.diagnostics.recentErrors.find((log) =>
    /wasm|registry|model/i.test(`${log.scope} ${log.message}`),
  );
  if (!registryLog) {
    return null;
  }

  return {
    description: i18n.t("settings.diagnostics.check.registry.issue"),
    detail: `${registryLog.scope}: ${registryLog.message}`,
  };
}

function getRuntimeErrorSource(
  log: AppSettingsSummary["diagnostics"]["recentErrors"][number],
): ErrorDisplaySource {
  return /wasm|registry/i.test(`${log.scope} ${log.message}`) ? "wasm-nmt-registry" : "runtime";
}

function getChecklistTitle(id: string, fallback: string, i18n: DashboardTranslator): string {
  const translated = i18n.t(`settings.diagnostics.issue.${id}.title` as DashboardMessageKey);
  return translated.startsWith("settings.diagnostics.issue.") ? fallback : translated;
}

function getChecklistDescription(id: string, fallback: string, i18n: DashboardTranslator): string {
  const translated = i18n.t(`settings.diagnostics.issue.${id}.description` as DashboardMessageKey);
  return translated.startsWith("settings.diagnostics.issue.") ? fallback : translated;
}

export function createProvidersExperimentalModel(
  summary: AppSettingsSummary,
  collections: ProviderCollections,
): ProvidersExperimentalModel {
  return {
    nativeFirst: summary.settings.nativeFirst,
    systemProviders: collections.systemProviders,
    managedProviders: collections.managedProviders,
    selectedFallbackProvider: collections.selectedFallbackProvider,
    fallbackProviderDefinition: summary.fallbackProviderDefinition,
    ai: summary.ai,
    ollama: summary.ollama,
    customProviders: summary.settings.ai.customProviders,
  };
}

export function createCacheExperimentalModel(
  summary: AppSettingsSummary,
  startupBehaviorOptions: SearchableSelectOption[],
): CacheExperimentalModel {
  const wasmNmtConfig = getFallbackProviderConfig(summary.settings.fallbackTranslation, "wasm-nmt");

  return {
    startupMode: summary.settings.startupMode,
    startupBehaviorOptions,
    cacheStats: {
      capabilityEntries: summary.runtime.cacheSummary?.capability.entries,
      recipeEntries: summary.runtime.cacheSummary?.recipe.entries,
      translationEntries: summary.runtime.cacheSummary?.translation.entries,
    },
    cacheEnabled: summary.settings.cacheEnabled,
    recipeCacheEnabled: summary.settings.recipeCacheEnabled,
    translationCacheEnabled: summary.settings.translationCacheEnabled,
    recipeCacheTtlHours: summary.settings.recipeCacheTtlHours,
    maxCacheEntries: summary.settings.maxCacheEntries,
    ollamaHealthCheckIntervalMinutes: summary.settings.ollamaHealthCheckIntervalMinutes,
    wasmNmtEnabled: wasmNmtConfig.enabled !== false,
    wasmNmtAutoInitialize: wasmNmtConfig.loadPolicy === "eager",
  };
}

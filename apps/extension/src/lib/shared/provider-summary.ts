import type { StoredWebLlmRuntimeState } from "~/lib/ai/types";
import type { PermissionStatusSummary } from "~/lib/browser/permissions";
import type { BrowserTargetCapabilities } from "~/lib/browser/target";
import type { SiteLanguageCapability } from "~/lib/language/types";
import { getStoredWebLlmRuntimeState } from "~/lib/storage/state";
import type { ExtensionSettings, ProviderSettingsEntry } from "~/lib/storage/settings";
import { getProviderSettingsEntry } from "~/lib/storage/settings";
import {
  getRegisteredTranslationProviders,
  type ExtensionTranslationProvider,
  type ProviderState,
  type TranslationLanguagePair,
  type TranslationProviderId,
  type TranslationProviderStatus,
  type TranslationTransport,
} from "~/lib/translation/providers/base";
import {
  buildProviderScopedTranslationProviderContext,
  buildTranslationProviderContext,
  getManagedTranslationProviderStatus,
  getTranslationProviderEnabled,
} from "~/lib/translation/provider-status";
import type { TranslationProviderSetupRequirement } from "../../../../../packages/translation-runtime/src/index.js";

export type ProviderId =
  | "native-site-switch"
  | "browser-built-in-translation"
  | TranslationProviderId;

export interface ProviderSummary {
  id: ProviderId;
  kind: "system" | "provider";
  role: string;
  name: string;
  state: ProviderState;
  description: string;
  detail: string;
  actionLabel: string;
  supported?: boolean;
  pairSupported?: boolean;
  pairSupportReason?: string;
  canInitialize?: boolean;
  canWarmup?: boolean;
  canRetry?: boolean;
  level: 1 | 2 | 3;
  isEnabled?: boolean;
  isRemote?: boolean;
  fallbackEligible?: boolean;
  selectedAsPreferred?: boolean;
  priorityIndex?: number;
  transport?: TranslationTransport;
  supportedTransports: TranslationTransport[];
  recommendedTransport?: TranslationTransport;
  setupRequirements: TranslationProviderSetupRequirement[];
  badges: string[];
  safetyNotes: string[];
  configuration: {
    enabled?: boolean;
    transport?: TranslationTransport;
    baseUrl?: string;
    model?: string;
    canConfigureTransport: boolean;
    canConfigureBaseUrl: boolean;
    canConfigureModel: boolean;
  };
}

interface ProviderPairSupport {
  pairSupported: boolean;
  pairSupportReason: string;
}

interface ProviderStatusSnapshot {
  nativeSupported: boolean;
  sourceLanguage: string | undefined;
  targetLanguage: string;
  browserTarget: BrowserTargetCapabilities;
  permissionSummary: PermissionStatusSummary;
  nativeStatus: TranslationProviderStatus;
  registeredProviders: ExtensionTranslationProvider[];
  providerStatuses: Map<TranslationProviderId, TranslationProviderStatus>;
  webllmRuntimeState: StoredWebLlmRuntimeState | null;
}

function doesPairMatch(
  pair: TranslationLanguagePair,
  sourceLanguage: string | undefined,
  targetLanguage: string,
): boolean {
  const sourceMatches =
    pair.source === "any" ||
    !sourceLanguage ||
    sourceLanguage === "auto" ||
    pair.source === sourceLanguage;
  const targetMatches = pair.target === "any" || pair.target === targetLanguage;

  return sourceMatches && targetMatches;
}

function getPairSupport(
  providerId: ProviderId,
  status: TranslationProviderStatus,
  sourceLanguage: string | undefined,
  targetLanguage: string,
): ProviderPairSupport {
  const pairs = status.supportedLanguagePairs ?? [];

  if (providerId === "native-site-switch") {
    return {
      pairSupported: status.available,
      pairSupportReason: status.available
        ? "Current site exposes a native switching path."
        : "Current site does not expose a native language switching path.",
    };
  }

  if (pairs.length === 0) {
    return {
      pairSupported: status.available,
      pairSupportReason:
        "Provider does not expose explicit pair constraints and is treated as broadly capable when ready.",
    };
  }

  const pairSupported = pairs.some((pair) => doesPairMatch(pair, sourceLanguage, targetLanguage));

  return {
    pairSupported,
    pairSupportReason: pairSupported
      ? `Current pair ${sourceLanguage ?? "auto"} -> ${targetLanguage} is supported.`
      : `Current pair ${sourceLanguage ?? "auto"} -> ${targetLanguage} is not in the advertised supported set.`,
  };
}

function createNativeStatus(nativeSupported: boolean): TranslationProviderStatus {
  return {
    id: "mock",
    kind: "mock",
    label: "Native Site Switch",
    description: "",
    transport: "local-runtime",
    state: nativeSupported ? "ready" : "unsupported",
    available: nativeSupported,
    detail: "",
    checkedAt: new Date().toISOString(),
  };
}

async function collectProviderStatusSnapshot(
  capability: SiteLanguageCapability | null,
  settings: ExtensionSettings,
  currentMode: "lite" | "enhanced",
  browserTarget: BrowserTargetCapabilities,
  permissionSummary: PermissionStatusSummary,
): Promise<ProviderStatusSnapshot> {
  const nativeSupported = Boolean(
    capability?.supportedLanguages.some((option) => option.available),
  );
  const sourceLanguage = capability?.pageLang;
  const targetLanguage = settings.defaultTargetLanguage;
  const baseProviderContext = buildTranslationProviderContext(settings, {
    sourceLanguage,
    targetLanguage,
    currentMode,
  });
  const registeredProviders = getRegisteredTranslationProviders();
  const providerStatuses = await Promise.all(
    registeredProviders.map(async (provider) => {
      const context = buildProviderScopedTranslationProviderContext(settings, provider.id, {
        ...baseProviderContext,
        enabled: getTranslationProviderEnabled(provider.id, settings),
      });

      return [
        provider.id,
        await getManagedTranslationProviderStatus(provider.id, settings, context),
      ] as const;
    }),
  );

  return {
    nativeSupported,
    sourceLanguage,
    targetLanguage,
    browserTarget,
    permissionSummary,
    nativeStatus: createNativeStatus(nativeSupported),
    registeredProviders,
    providerStatuses: new Map(providerStatuses),
    webllmRuntimeState: await getStoredWebLlmRuntimeState(),
  };
}

function getProviderStatus(
  snapshot: ProviderStatusSnapshot,
  providerId: TranslationProviderId,
): TranslationProviderStatus {
  const status = snapshot.providerStatuses.get(providerId);
  if (!status) {
    throw new Error(`Missing provider status for ${providerId}`);
  }

  return status;
}

function getWebLlmActionLabel(
  runtimeState: StoredWebLlmRuntimeState | null,
  settings: ExtensionSettings,
): string {
  if (!settings.webllmEnabled) {
    return "Disabled";
  }

  if (!runtimeState || runtimeState.state === "download-required") {
    return "Initialize model";
  }

  if (runtimeState.state === "initializing") {
    return "Initializing";
  }

  if (runtimeState.state === "warming-up") {
    return "Warming up";
  }

  if (runtimeState.state === "ready") {
    return runtimeState.warmedUpAt ? "Ready" : "Warm up model";
  }

  if (runtimeState.state === "error") {
    return "Retry initialization";
  }

  return settings.preferredFallbackProvider === "webllm"
    ? "Selected enhanced fallback"
    : "Enhanced fallback";
}

function getWebLlmDetail(
  status: TranslationProviderStatus,
  runtimeState: StoredWebLlmRuntimeState | null,
): string {
  const loadDetail =
    runtimeState?.loadSource === "cold-start"
      ? "This looks like the first local model load for the current profile."
      : runtimeState?.loadSource === "cache-reused"
        ? "Cached WebLLM model assets should be reusable in this host."
        : runtimeState?.loadSource === "host-rebuild"
          ? "The offscreen host was rebuilt, so the model must be reattached even though cached assets can be reused."
          : undefined;
  const hostDetail = runtimeState?.hostCheckedAt
    ? `Last host check: ${runtimeState.hostCheckedAt}.`
    : undefined;
  const transportDetail =
    runtimeState?.transport && runtimeState.transport !== "none"
      ? `Transport: ${runtimeState.transport}.`
      : undefined;
  const diagnosticsDetail = runtimeState?.diagnostics?.maxStorageBufferBindingSize
    ? `Max storage buffer binding size: ${runtimeState.diagnostics.maxStorageBufferBindingSize}.`
    : undefined;

  if (!runtimeState) {
    return status.detail ?? "Model assets and runtime wiring are not ready yet.";
  }

  if (runtimeState.state === "download-required") {
    return [
      `Model ${runtimeState.model} is configured, but the current extension runtime still needs to load it.`,
      loadDetail,
      hostDetail,
    ]
      .filter(Boolean)
      .join(" ");
  }

  if (runtimeState.state === "initializing") {
    const progress =
      typeof runtimeState.progress === "number"
        ? ` ${Math.round(runtimeState.progress * 100)}%`
        : "";
    return [
      `${runtimeState.progressLabel ?? `Initializing model ${runtimeState.model}.`}${progress}`,
      loadDetail,
      hostDetail,
      transportDetail,
    ]
      .filter(Boolean)
      .join(" ");
  }

  if (runtimeState.state === "warming-up") {
    return [
      runtimeState.progressLabel ?? `WebLLM is warming up model ${runtimeState.model}.`,
      loadDetail,
      hostDetail,
      transportDetail,
    ]
      .filter(Boolean)
      .join(" ");
  }

  if (runtimeState.state === "ready") {
    const gpuVendor = runtimeState.diagnostics?.gpuVendor?.trim();
    return runtimeState.warmedUpAt
      ? [
          `WebLLM is warmed up and ready with model ${runtimeState.model}${gpuVendor ? ` on ${gpuVendor}` : ""}.`,
          loadDetail,
          hostDetail,
          transportDetail,
          diagnosticsDetail,
        ]
          .filter(Boolean)
          .join(" ")
      : [
          `WebLLM has loaded model ${runtimeState.model}${gpuVendor ? ` on ${gpuVendor}` : ""}, but warmup has not run yet.`,
          loadDetail,
          hostDetail,
          transportDetail,
          diagnosticsDetail,
        ]
          .filter(Boolean)
          .join(" ");
  }

  if (runtimeState.state === "error") {
    return [runtimeState.lastError ?? status.detail, loadDetail, hostDetail, transportDetail]
      .filter(Boolean)
      .join(" ");
  }

  return [
    status.detail ?? "Model assets and runtime wiring are not ready yet.",
    loadDetail,
    hostDetail,
    transportDetail,
  ]
    .filter(Boolean)
    .join(" ");
}

function getProviderRole(provider: ExtensionTranslationProvider): string {
  if (provider.id === "ollama") {
    return "Local server fallback";
  }

  if (provider.id === "lmstudio") {
    return "Local OpenAI-compatible fallback";
  }

  if (provider.id === "webllm") {
    return "Browser runtime fallback";
  }

  if (provider.id === "wasm-nmt") {
    return "Offline baseline fallback";
  }

  if (provider.id === "gateway") {
    return "Remote gateway fallback";
  }

  if (provider.kind === "remote-service") {
    return "Remote fallback adapter";
  }

  if (provider.id === "mock") {
    return "Deterministic test fallback";
  }

  return "Fallback provider";
}

function getProviderLevel(provider: ExtensionTranslationProvider): 1 | 2 | 3 {
  if (provider.id === "mock") {
    return 1;
  }

  if (provider.id === "webllm" || provider.kind === "remote-service") {
    return 3;
  }

  return 2;
}

function getProviderBadges(
  provider: ExtensionTranslationProvider,
  status: TranslationProviderStatus,
): string[] {
  const badges: string[] = [];

  if (provider.kind === "remote-service") {
    badges.push("Remote");
  } else {
    badges.push("Local");
  }

  if (provider.meta.capabilities?.experimental === true) {
    badges.push("Experimental");
  }

  if (
    provider.meta.recommendedTransport &&
    provider.meta.recommendedTransport !== provider.meta.transport
  ) {
    badges.push("Gateway Recommended");
  }

  if (status.transport === "browser-direct") {
    badges.push("Browser-direct");
  }

  return badges;
}

function getProviderSafetyNotes(
  provider: ExtensionTranslationProvider,
  status: TranslationProviderStatus,
): string[] {
  const notes: string[] = [];

  if (provider.kind === "remote-service") {
    notes.push("Page text may leave your device.");
  }

  if (
    provider.meta.supportedTransports?.includes("browser-direct") ||
    status.transport === "browser-direct"
  ) {
    notes.push("Browser-direct may fail due to CORS/CSP.");
  }

  if (provider.meta.recommendedTransport) {
    notes.push(`Recommended transport: ${provider.meta.recommendedTransport}.`);
  }

  if (provider.id === "gateway") {
    notes.push("Add a gateway/base URL before enabling remote routing.");
  }

  return notes.filter((note, index, collection) => collection.indexOf(note) === index);
}

function canConfigureBaseUrl(provider: ExtensionTranslationProvider): boolean {
  return provider.id === "ollama" || provider.id === "lmstudio" || provider.kind === "remote-service";
}

function canConfigureModel(provider: ExtensionTranslationProvider): boolean {
  return (
    provider.id === "ollama" ||
    provider.id === "webllm" ||
    provider.id === "chatgpt" ||
    provider.id === "gateway" ||
    provider.id === "lmstudio"
  );
}

function hasConfiguredProviderValue(value: string | undefined): boolean {
  return Boolean(value?.trim());
}

function isProviderConfigured(
  providerId: TranslationProviderId,
  settingsEntry: ProviderSettingsEntry,
): boolean {
  if (providerId === "gateway" || providerId === "lmstudio") {
    return (
      hasConfiguredProviderValue(settingsEntry.baseUrl) &&
      hasConfiguredProviderValue(settingsEntry.model)
    );
  }

  return true;
}

function getProviderDetail(
  provider: ExtensionTranslationProvider,
  status: TranslationProviderStatus,
  settingsEntry: ProviderSettingsEntry,
): string {
  if (provider.id === "gateway") {
    if (!isProviderConfigured(provider.id, settingsEntry)) {
      return "Remote fallback. Page text may leave your device. Add a gateway/base URL and model before enabling this provider.";
    }

    if (settingsEntry.enabled === false) {
      return "Configured remote fallback. It stays out of routing until you enable it.";
    }
  }

  if (provider.id === "lmstudio") {
    if (!isProviderConfigured(provider.id, settingsEntry)) {
      return "Local OpenAI-compatible fallback. Confirm the local LM Studio endpoint and model before enabling this provider.";
    }

    if (settingsEntry.enabled === false) {
      return "Configured local fallback. It stays out of routing until you enable it.";
    }
  }

  return provider.id === "webllm"
    ? getWebLlmDetail(status, null)
    : (status.detail ?? provider.meta.description);
}

function createProviderConfiguration(
  provider: ExtensionTranslationProvider,
  settingsEntry: ProviderSettingsEntry,
  status: TranslationProviderStatus,
): ProviderSummary["configuration"] {
  return {
    enabled: settingsEntry.enabled,
    transport: settingsEntry.transport ?? status.transport,
    baseUrl: settingsEntry.baseUrl,
    model: settingsEntry.model,
    canConfigureTransport: (provider.meta.supportedTransports?.length ?? 0) > 1,
    canConfigureBaseUrl: canConfigureBaseUrl(provider),
    canConfigureModel: canConfigureModel(provider),
  };
}

function getProviderActionLabel(
  provider: ExtensionTranslationProvider,
  status: TranslationProviderStatus,
  settings: ExtensionSettings,
): string {
  if (provider.id === "webllm") {
    return getWebLlmActionLabel(null, settings);
  }

  if (settings.preferredFallbackProvider === provider.id) {
    return "Preferred fallback";
  }

  if (!getTranslationProviderEnabled(provider.id, settings)) {
    return "Enable provider";
  }

  if (provider.id === "ollama") {
    return settings.preferOllama ? "Preferred local fallback" : "Local fallback";
  }

  if (provider.id === "wasm-nmt") {
    return settings.preferOfflineFallback ? "Preferred offline fallback" : "Offline baseline";
  }

  if (provider.kind === "remote-service") {
    return "Opt-in remote fallback";
  }

  if (provider.id === "mock") {
    return "Deterministic fallback";
  }

  return status.available ? "Available fallback" : "Unavailable";
}

function createNativeSiteSummary(
  snapshot: ProviderStatusSnapshot,
  settings: ExtensionSettings,
): ProviderSummary {
  const pairSupport = getPairSupport(
    "native-site-switch",
    snapshot.nativeStatus,
    snapshot.sourceLanguage,
    snapshot.targetLanguage,
  );

  return {
    id: "native-site-switch",
    kind: "system",
    role: "Primary site-native route",
    name: "Native Site Switch",
    state: snapshot.nativeSupported ? (settings.nativeFirst ? "ready" : "checking") : "unsupported",
    description: "Use the website's own language switcher whenever possible.",
    detail: snapshot.nativeSupported
      ? settings.nativeFirst
        ? "Current page exposes native language controls."
        : "Native capability is detected, but native-first is currently disabled."
      : "Current page does not expose a reliable native language switch.",
    actionLabel: snapshot.nativeSupported ? "Available now" : "Unavailable here",
    supported: snapshot.nativeSupported,
    pairSupported: pairSupport.pairSupported,
    pairSupportReason: pairSupport.pairSupportReason,
    level: 1,
    supportedTransports: [],
    setupRequirements: [],
    badges: ["Native First"],
    safetyNotes: [],
    configuration: {
      canConfigureTransport: false,
      canConfigureBaseUrl: false,
      canConfigureModel: false,
    },
  };
}

function createBrowserBuiltInTranslationSummary(snapshot: ProviderStatusSnapshot): ProviderSummary {
  const supportedByBrowser = snapshot.browserTarget.supportsBuiltInAi;
  const permissionReady = snapshot.permissionSummary.injectable;
  const state = !supportedByBrowser ? "unsupported" : permissionReady ? "ready" : "checking";

  return {
    id: "browser-built-in-translation",
    kind: "system",
    role: "Capability summary only",
    name: "Browser Built-in Translation",
    state,
    description:
      "Capability summary card for browser-native translation primitives and page eligibility.",
    detail: !supportedByBrowser
      ? snapshot.browserTarget.browserNote
      : permissionReady
        ? "Browser-native AI capabilities are present and the current page is injectable."
        : (snapshot.permissionSummary.blockedReason ??
          "Browser-native capabilities exist, but the current page cannot use them right now."),
    actionLabel: supportedByBrowser
      ? permissionReady
        ? "Capability available"
        : "Page blocked"
      : "Not supported here",
    supported: supportedByBrowser,
    pairSupported: supportedByBrowser && permissionReady,
    pairSupportReason: supportedByBrowser
      ? permissionReady
        ? `The browser runtime may assist the current target language ${snapshot.targetLanguage}.`
        : (snapshot.permissionSummary.blockedReason ??
          "The browser runtime exists, but current page injection is blocked.")
      : "This browser does not expose the built-in AI capability used by the extension summary.",
    level: 1,
    supportedTransports: [],
    setupRequirements: [],
    badges: ["Capability"],
    safetyNotes: [],
    configuration: {
      canConfigureTransport: false,
      canConfigureBaseUrl: false,
      canConfigureModel: false,
    },
  };
}

function createRegisteredProviderSummary(
  snapshot: ProviderStatusSnapshot,
  settings: ExtensionSettings,
  provider: ExtensionTranslationProvider,
): ProviderSummary {
  const status = getProviderStatus(snapshot, provider.id);
  const pairSupport = getPairSupport(
    provider.id,
    status,
    snapshot.sourceLanguage,
    snapshot.targetLanguage,
  );
  const settingsEntry = getProviderSettingsEntry(settings, provider.id);
  const configuration = createProviderConfiguration(provider, settingsEntry, status);
  const supportedTransports = provider.meta.supportedTransports ?? [provider.meta.transport];

  return {
    id: provider.id,
    kind: "provider",
    role: getProviderRole(provider),
    name: status.label,
    state: status.state,
    description: status.description ?? provider.meta.description,
    detail:
      provider.id === "webllm"
        ? getWebLlmDetail(status, snapshot.webllmRuntimeState)
        : getProviderDetail(provider, status, settingsEntry),
    actionLabel:
      provider.id === "webllm"
        ? getWebLlmActionLabel(snapshot.webllmRuntimeState, settings)
        : getProviderActionLabel(provider, status, settings),
    supported: status.state !== "unsupported" && status.state !== "not-installed",
    pairSupported: pairSupport.pairSupported,
    pairSupportReason: pairSupport.pairSupportReason,
    canInitialize:
      provider.id === "wasm-nmt"
        ? settings.wasmNmtEnabled && status.state !== "ready" && status.state !== "unsupported"
        : provider.id === "webllm"
          ? settings.webllmEnabled &&
            (status.state === "download-required" || status.state === "error")
          : false,
    canWarmup:
      provider.id === "webllm" &&
      settings.webllmEnabled &&
      status.state === "ready" &&
      !snapshot.webllmRuntimeState?.warmedUpAt,
    canRetry:
      provider.id === "webllm"
        ? settings.webllmEnabled && status.state === "error"
        : provider.id === "wasm-nmt"
          ? settings.wasmNmtEnabled && status.state === "error"
          : false,
    level: getProviderLevel(provider),
    isEnabled: getTranslationProviderEnabled(provider.id, settings),
    isRemote: provider.kind === "remote-service",
    fallbackEligible: getTranslationProviderEnabled(provider.id, settings),
    selectedAsPreferred: settings.preferredFallbackProvider === provider.id,
    priorityIndex: settings.providerPriorityOrder.indexOf(provider.id),
    transport: configuration.transport ?? status.transport,
    supportedTransports,
    recommendedTransport: provider.meta.recommendedTransport,
    setupRequirements: status.setupRequirements ?? provider.meta.setupRequirements ?? [],
    badges: getProviderBadges(provider, status),
    safetyNotes: getProviderSafetyNotes(provider, status),
    configuration,
  };
}

function createProviderSummaries(
  snapshot: ProviderStatusSnapshot,
  settings: ExtensionSettings,
): ProviderSummary[] {
  return [
    createNativeSiteSummary(snapshot, settings),
    createBrowserBuiltInTranslationSummary(snapshot),
    ...snapshot.registeredProviders.map((provider) =>
      createRegisteredProviderSummary(snapshot, settings, provider),
    ),
  ];
}

export async function buildProviderSummaries(
  capability: SiteLanguageCapability | null,
  settings: ExtensionSettings,
  currentMode: "lite" | "enhanced",
  browserTarget: BrowserTargetCapabilities,
  permissionSummary: PermissionStatusSummary,
): Promise<ProviderSummary[]> {
  const snapshot = await collectProviderStatusSnapshot(
    capability,
    settings,
    currentMode,
    browserTarget,
    permissionSummary,
  );
  return createProviderSummaries(snapshot, settings);
}

import type { StoredWebLlmRuntimeState } from "~/lib/ai/types";
import type { PermissionStatusSummary } from "~/lib/browser/permissions";
import type { BrowserTargetCapabilities } from "~/lib/browser/target";
import type { SiteLanguageCapability } from "~/lib/language/types";
import { getStoredWebLlmRuntimeState } from "~/lib/storage/state";
import { MOCK_TRANSLATION_ENABLED } from "~/lib/runtime/feature-flags";
import type { ExtensionSettings } from "~/lib/storage/settings";
import {
  type ProviderState,
  type TranslationLanguagePair,
  type TranslationProviderContext,
  type TranslationProviderStatus,
} from "~/lib/translation/providers/base";
import {
  buildTranslationProviderContext,
  getManagedTranslationProviderStatus,
  getTranslationProviderEnabled,
} from "~/lib/translation/provider-status";

export type ProviderId =
  | "native-site-switch"
  | "browser-built-in-translation"
  | "mock"
  | "ollama"
  | "wasm-nmt"
  | "lmstudio"
  | "webllm";

export interface ProviderSummary {
  id: ProviderId;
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
}

type ManagedProviderId = "mock" | "ollama" | "wasm-nmt" | "webllm";
const MANAGED_PROVIDER_IDS: readonly ManagedProviderId[] = MOCK_TRANSLATION_ENABLED
  ? ["mock", "ollama", "wasm-nmt", "webllm"]
  : ["ollama", "wasm-nmt", "webllm"];

interface ProviderPairSupport {
  pairSupported: boolean;
  pairSupportReason: string;
}

interface ProviderStatusSnapshot {
  nativeSupported: boolean;
  sourceLanguage: string | undefined;
  targetLanguage: string;
  isOnline: boolean;
  browserTarget: BrowserTargetCapabilities;
  permissionSummary: PermissionStatusSummary;
  nativeStatus: TranslationProviderStatus;
  managedStatuses: Map<ManagedProviderId, TranslationProviderStatus>;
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

async function collectManagedProviderStatuses(
  settings: ExtensionSettings,
  providerContext: TranslationProviderContext,
): Promise<Map<ManagedProviderId, TranslationProviderStatus>> {
  const providerStatuses = await Promise.all(
    MANAGED_PROVIDER_IDS.map(async (providerId) => {
      const context = {
        ...providerContext,
        enabled: getTranslationProviderEnabled(providerId, settings),
      };

      return [
        providerId,
        await getManagedTranslationProviderStatus(providerId, settings, context),
      ] as const;
    }),
  );

  return new Map(providerStatuses);
}

function getManagedProviderStatus(
  snapshot: ProviderStatusSnapshot,
  providerId: ManagedProviderId,
): TranslationProviderStatus {
  const status = snapshot.managedStatuses.get(providerId);
  if (!status) {
    throw new Error(`Missing provider status for ${providerId}`);
  }

  return status;
}

function createNativeStatus(nativeSupported: boolean): TranslationProviderStatus {
  return {
    id: "mock",
    kind: "mock",
    transport: "local-runtime",
    label: "Native Site Switch",
    description: "",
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
  const isOnline = typeof navigator === "undefined" ? true : navigator.onLine;
  const providerContext = buildTranslationProviderContext(settings, {
    sourceLanguage,
    targetLanguage,
    currentMode,
  });

  return {
    nativeSupported,
    sourceLanguage,
    targetLanguage,
    isOnline,
    browserTarget,
    permissionSummary,
    nativeStatus: createNativeStatus(nativeSupported),
    managedStatuses: await collectManagedProviderStatuses(settings, providerContext),
    webllmRuntimeState: await getStoredWebLlmRuntimeState(),
  };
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
  };
}

function createMockSummary(
  snapshot: ProviderStatusSnapshot,
  settings: ExtensionSettings,
): ProviderSummary {
  const status = getManagedProviderStatus(snapshot, "mock");
  const pairSupport = getPairSupport(
    "mock",
    status,
    snapshot.sourceLanguage,
    snapshot.targetLanguage,
  );

  return {
    id: "mock",
    name: status.label,
    state: status.state,
    description:
      status.description ??
      "Simple local fallback that rewrites visible text so fallback behavior stays inspectable.",
    detail: status.detail ?? "Always available as the deterministic last fallback provider.",
    actionLabel:
      settings.preferredFallbackProvider === "mock" ? "Selected fallback" : "Always available",
    supported: true,
    pairSupported: pairSupport.pairSupported,
    pairSupportReason: pairSupport.pairSupportReason,
    level: 1,
  };
}

function createBrowserBuiltInTranslationSummary(snapshot: ProviderStatusSnapshot): ProviderSummary {
  const supportedByBrowser = snapshot.browserTarget.supportsBuiltInAi;
  const permissionReady = snapshot.permissionSummary.injectable;
  const state = !supportedByBrowser ? "unsupported" : permissionReady ? "ready" : "checking";

  return {
    id: "browser-built-in-translation",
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
  };
}

function createOllamaSummary(
  snapshot: ProviderStatusSnapshot,
  settings: ExtensionSettings,
): ProviderSummary {
  const status = getManagedProviderStatus(snapshot, "ollama");
  const pairSupport = getPairSupport(
    "ollama",
    status,
    snapshot.sourceLanguage,
    snapshot.targetLanguage,
  );

  return {
    id: "ollama",
    name: status.label,
    state: status.state,
    description:
      status.description ??
      "Local server provider used when a compatible Ollama endpoint is reachable.",
    detail: status.detail ?? `No reachable Ollama service detected at ${settings.ollamaBaseUrl}.`,
    actionLabel:
      settings.preferredFallbackProvider === "ollama" || settings.preferOllama
        ? "Preferred when ready"
        : "Optional local fallback",
    supported: Boolean(status.available),
    pairSupported: pairSupport.pairSupported,
    pairSupportReason: pairSupport.pairSupportReason,
    level: 2,
  };
}

function createWasmNmtSummary(
  snapshot: ProviderStatusSnapshot,
  settings: ExtensionSettings,
): ProviderSummary {
  const status = getManagedProviderStatus(snapshot, "wasm-nmt");
  const pairSupport = getPairSupport(
    "wasm-nmt",
    status,
    snapshot.sourceLanguage,
    snapshot.targetLanguage,
  );

  return {
    id: "wasm-nmt",
    name: status.label,
    state: status.state,
    description:
      status.description ??
      "Lightweight offline translation baseline for deterministic browser-side fallback.",
    detail: status.detail ?? "WASM NMT baseline is not ready yet.",
    actionLabel:
      settings.preferredFallbackProvider === "wasm-nmt" || settings.preferOfflineFallback
        ? "Preferred offline fallback"
        : "Offline baseline",
    supported: status.state !== "unsupported",
    pairSupported: pairSupport.pairSupported,
    pairSupportReason: pairSupport.pairSupportReason,
    canInitialize:
      settings.wasmNmtEnabled && status.state !== "ready" && status.state !== "unsupported",
    canRetry: settings.wasmNmtEnabled && status.state === "error",
    level: 2,
  };
}

function createLmStudioSummary(snapshot: ProviderStatusSnapshot): ProviderSummary {
  return {
    id: "lmstudio",
    name: "LM Studio",
    state: snapshot.isOnline ? "not-installed" : "offline",
    description: "Desktop model host placeholder reserved for a future local provider integration.",
    detail: snapshot.isOnline
      ? "Not connected in this phase; the card remains as an architectural placeholder."
      : "Offline environment detected; no local LM Studio checks were attempted.",
    actionLabel: "Future support",
    supported: false,
    pairSupported: false,
    pairSupportReason: "LM Studio is not integrated in this phase.",
    level: 2,
  };
}

function createWebLlmSummary(
  snapshot: ProviderStatusSnapshot,
  settings: ExtensionSettings,
): ProviderSummary {
  const status = getManagedProviderStatus(snapshot, "webllm");
  const runtimeState = snapshot.webllmRuntimeState;
  const pairSupport = getPairSupport(
    "webllm",
    status,
    snapshot.sourceLanguage,
    snapshot.targetLanguage,
  );

  return {
    id: "webllm",
    name: status.label,
    state: status.state,
    description:
      status.description ??
      "Browser-side enhanced provider with initialization and warmup lifecycle management.",
    detail: getWebLlmDetail(status, runtimeState),
    actionLabel: getWebLlmActionLabel(runtimeState, settings),
    supported: status.state !== "unsupported" && status.state !== "not-installed",
    pairSupported: pairSupport.pairSupported,
    pairSupportReason: pairSupport.pairSupportReason,
    canInitialize:
      settings.webllmEnabled && (status.state === "download-required" || status.state === "error"),
    canWarmup: settings.webllmEnabled && status.state === "ready" && !runtimeState?.warmedUpAt,
    canRetry: settings.webllmEnabled && status.state === "error",
    level: 3,
  };
}

function createProviderSummaries(
  snapshot: ProviderStatusSnapshot,
  settings: ExtensionSettings,
): ProviderSummary[] {
  return [
    createNativeSiteSummary(snapshot, settings),
    createBrowserBuiltInTranslationSummary(snapshot),
    ...(MOCK_TRANSLATION_ENABLED ? [createMockSummary(snapshot, settings)] : []),
    createOllamaSummary(snapshot, settings),
    createWasmNmtSummary(snapshot, settings),
    createLmStudioSummary(snapshot),
    createWebLlmSummary(snapshot, settings),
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

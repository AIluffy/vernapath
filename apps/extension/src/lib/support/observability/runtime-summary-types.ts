import type { StoredWebLlmRuntimeState } from "~/lib/domains/ai/types";
import type { SiteLanguageCapability } from "~/lib/domains/language/types";
import type { StoredWasmNmtRuntimeState } from "~/lib/domains/translation/providers/wasm-nmt-runtime";
import type { TranslationProviderId } from "~/lib/domains/translation/providers/registry";
import type { LatestRouteTrace } from "~/lib/domains/translation/types";
import type { BrowserTargetCapabilities } from "~/lib/platform/browser/target";
import type { PermissionStatusSummary } from "~/lib/platform/browser/permissions";
import type { TabRuntimeSessionState } from "~/lib/platform/runtime/session-state";
import type { RuntimeMode } from "~/lib/platform/runtime/mode-manager";
import type { RuntimeLogEvent } from "~/lib/support/shared/logger";
import type { MetricsSnapshot } from "~/lib/support/shared/metrics";
import type { StartupMode } from "~/lib/domains/settings/store";
import type { ProviderSummary } from "~/lib/support/observability/provider-summary";
import type { ReleaseChecklistItem } from "~/lib/support/observability/release-checklist";
import type { RuntimeTabCapabilityState } from "~/lib/support/observability/runtime-tab-context";
import type { RouteTraceSummary } from "~/lib/domains/translation/route-trace";

export interface RuntimeSummary {
  generatedAt: string;
  currentTabTitle?: string;
  currentTabUrl?: string;
  capability: SiteLanguageCapability | null;
  entries: RuntimeTabCapabilityState["entries"];
  nativeSupported: boolean;
  lightweightMode: boolean;
  fallbackAvailable: boolean;
  defaultTargetLanguage: string;
  nativeFirst: boolean;
  debug: boolean;
  selectedFallbackProviderId: TranslationProviderId;
  ollamaBaseUrl: string;
  recipeCacheEnabled: boolean;
  recipeCacheTtlHours: number;
  llmRecipeAssistEnabled: boolean;
  minConfidenceForSkippingLlm: number;
  allowRecipeAutoPromote: boolean;
  wasmNmtEnabled: boolean;
  wasmNmtAutoInitialize: boolean;
  webllmEnabled: boolean;
  webllmAutoWarmup: boolean;
  preferredWebllmModel: string;
  startupMode: StartupMode;
  currentMode: "lite" | "enhanced";
  runtimeMode: RuntimeMode;
  fallbackProviderOrder: TranslationProviderId[];
  currentLanguagePair: {
    source?: string;
    target: string;
  };
  currentCapabilitySource: SiteLanguageCapability["capabilitySource"];
  recipeMatched: boolean;
  lastRecipeVerification: SiteLanguageCapability["lastRecipeVerification"];
  diagnosticsEnabled: boolean;
  performanceTracingEnabled: boolean;
  cacheEnabled: boolean;
  translationCacheEnabled: boolean;
  maxRecentLogs: number;
  maxCacheEntries: number;
  browserTarget: BrowserTargetCapabilities;
  permissionSummary: PermissionStatusSummary;
  currentPageSummary: {
    url?: string;
    pageLanguage?: string;
    capabilitySource?: SiteLanguageCapability["capabilitySource"];
    switchMode?: SiteLanguageCapability["switchMode"];
    activeProvider?: TabRuntimeSessionState["activeProvider"];
    selectedProvider?: string;
    providerSelectionReason?: string;
    selectionReason?: string;
    primaryFailureReason?: string;
    failureReason?: string;
    latestRoute?: RouteTraceSummary;
    latestRouteTrace?: LatestRouteTrace;
    uiStatus?: TabRuntimeSessionState["uiStatus"];
  };
  cacheSummary: {
    capability: { hits: number; misses: number; entries: number };
    recipe: { hits: number; misses: number; entries: number };
    translation: { hits: number; misses: number; entries: number };
  };
  metrics: MetricsSnapshot;
  recentLogs: RuntimeLogEvent[];
  lastProviderSelection?: MetricsSnapshot["recentProviderSelections"][number];
  latestRoute?: RouteTraceSummary;
  latestRouteTrace?: LatestRouteTrace;
  activeTabSession?: TabRuntimeSessionState | null;
  recentTabSessions: TabRuntimeSessionState[];
  releaseChecklist: ReleaseChecklistItem[];
  verificationHighlights: string[];
  providers: ProviderSummary[];
  wasmNmtRuntimeState: StoredWasmNmtRuntimeState | null;
  webllmRuntimeState: StoredWebLlmRuntimeState | null;
  webllmRuntimeNote: string | null;
  webllmCachedModels: string[];
  webllmDiagnostics: {
    model?: string;
    state?: StoredWebLlmRuntimeState["state"];
    host?: StoredWebLlmRuntimeState["host"];
    transport?: StoredWebLlmRuntimeState["transport"];
    loadSource?: StoredWebLlmRuntimeState["loadSource"];
    hostCheckedAt?: string;
    initializedAt?: string;
    warmedUpAt?: string;
    lastError?: string;
    gpuVendor?: string;
    maxStorageBufferBindingSize?: number;
    browserConstraintNote: string;
  } | null;
}

export type RuntimeSummaryField = keyof RuntimeSummary;

export interface RuntimeSummaryLimits {
  recentLogs: number;
  recentTabSessions: number;
  releaseChecklist: number;
  verificationHighlights: number;
}

export const DEFAULT_RUNTIME_SUMMARY_LIMITS = {
  recentLogs: 8,
  recentTabSessions: 6,
  releaseChecklist: 6,
  verificationHighlights: 4,
} satisfies RuntimeSummaryLimits;

export const RUNTIME_SUMMARY_FIELDS = [
  "generatedAt",
  "currentTabTitle",
  "currentTabUrl",
  "capability",
  "entries",
  "nativeSupported",
  "lightweightMode",
  "fallbackAvailable",
  "defaultTargetLanguage",
  "nativeFirst",
  "debug",
  "selectedFallbackProviderId",
  "ollamaBaseUrl",
  "recipeCacheEnabled",
  "recipeCacheTtlHours",
  "llmRecipeAssistEnabled",
  "minConfidenceForSkippingLlm",
  "allowRecipeAutoPromote",
  "wasmNmtEnabled",
  "wasmNmtAutoInitialize",
  "webllmEnabled",
  "webllmAutoWarmup",
  "preferredWebllmModel",
  "startupMode",
  "currentMode",
  "runtimeMode",
  "fallbackProviderOrder",
  "currentLanguagePair",
  "currentCapabilitySource",
  "recipeMatched",
  "lastRecipeVerification",
  "diagnosticsEnabled",
  "performanceTracingEnabled",
  "cacheEnabled",
  "translationCacheEnabled",
  "maxRecentLogs",
  "maxCacheEntries",
  "browserTarget",
  "permissionSummary",
  "currentPageSummary",
  "cacheSummary",
  "metrics",
  "recentLogs",
  "lastProviderSelection",
  "latestRoute",
  "latestRouteTrace",
  "activeTabSession",
  "recentTabSessions",
  "releaseChecklist",
  "verificationHighlights",
  "providers",
  "wasmNmtRuntimeState",
  "webllmRuntimeState",
  "webllmRuntimeNote",
  "webllmCachedModels",
  "webllmDiagnostics",
] as const satisfies readonly RuntimeSummaryField[];

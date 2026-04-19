import type {
  DetectionProbeResult,
  LanguageUiStatus,
  NativeSwitchAttemptResult,
  ResolvedLanguageEntry,
  SiteLanguageCapability,
} from "~/lib/domains/language/types";
import type { DashboardPageRoute } from "~/lib/platform/browser/dashboard-page";
import type { DebugActionId } from "~/lib/support/debug/actions";
import type { TabRuntimeSessionState } from "~/lib/platform/runtime/session-state";
import type { ProviderSummary } from "~/lib/support/observability/provider-summary";
import type { RouteTraceSummary } from "~/lib/domains/translation/route-trace";
import type { RuntimeLogEvent } from "~/lib/support/shared/logger";
import type { MetricsSnapshot } from "~/lib/support/shared/metrics";
import type { LatestRouteTrace, TranslationResult } from "~/lib/domains/translation/types";
import type { TranslationProviderId } from "~/lib/domains/translation/providers/base";

export interface LanguageResolveMessage {
  type: "language.resolve";
  payload?: {
    forceFresh?: boolean;
    debugAllowedActions?: DebugActionId[];
  };
}

export interface LanguageResolveLocalMessage {
  type: "language.resolve.local";
  payload?: {
    tabId?: number;
    forceFresh?: boolean;
    useRecipeCache?: boolean;
    suppressPersistence?: boolean;
    debugAllowedActions?: DebugActionId[];
  };
}

export interface LanguageSwitchMessage {
  type: "language.switch";
  payload: {
    targetLanguage: string;
    debugAllowedActions?: DebugActionId[];
  };
}

export interface LanguageSwitchLocalMessage {
  type: "language.switch.local";
  payload: {
    targetLanguage: string;
    debugAllowedActions?: DebugActionId[];
  };
}

export interface LanguageStatusMessage {
  type: "language.status";
  payload: {
    status: LanguageUiStatus;
    targetLanguage?: string;
    detail?: string;
  };
}

export interface DashboardOpenMessage {
  type: "dashboard.open";
  payload: {
    route: DashboardPageRoute;
  };
}

export interface RecipePromoteLocalMessage {
  type: "recipe.promote.local";
}

export interface LanguageResolvePayload {
  capability: SiteLanguageCapability;
  entries: ResolvedLanguageEntry[];
}

export interface LanguageOperationPayload {
  status: LanguageUiStatus;
  targetLanguage: string;
  capability: SiteLanguageCapability;
  entries: ResolvedLanguageEntry[];
  nativeResult?: NativeSwitchAttemptResult;
  translationResult?: TranslationResult;
}

export interface LanguageResolveResponse {
  ok: true;
  type: "language.resolve" | "language.resolve.local";
  data: LanguageResolvePayload;
}

export interface LanguageSwitchResponse {
  ok: true;
  type: "language.switch" | "language.switch.local";
  data: LanguageOperationPayload;
}

export interface LanguageStatusResponse {
  ok: true;
  type: "language.status";
  data: LanguageStatusMessage["payload"];
}

export interface DashboardOpenResponse {
  ok: true;
  type: "dashboard.open";
  data: {
    route: DashboardPageRoute;
  };
}

export interface RecipePromoteLocalResponse {
  ok: true;
  type: "recipe.promote.local";
  data: LanguageResolvePayload;
}

export interface PageDebugPanelSnapshot {
  settings: {
    debug: boolean;
    showFloatingSwitcher: boolean;
    diagnosticsEnabled: boolean;
    nativeFirst: boolean;
    fallbackTranslation: {
      selectedProviderId: TranslationProviderId;
    };
    currentMode: "lite" | "enhanced";
    debugEnabledActions: DebugActionId[];
  };
  page: {
    url?: string;
    title?: string;
  };
  capability: SiteLanguageCapability;
  entries: ResolvedLanguageEntry[];
  session: TabRuntimeSessionState | null;
  providers: ProviderSummary[];
  cacheSummary: {
    capability: {
      hits: number;
      misses: number;
      entries: number;
    };
    recipe: {
      hits: number;
      misses: number;
      entries: number;
    };
    translation: {
      hits: number;
      misses: number;
      entries: number;
    };
  };
  recentLogs: RuntimeLogEvent[];
  lastProviderSelection?: MetricsSnapshot["recentProviderSelections"][number];
  routeExplanation?: RouteTraceSummary;
  latestRouteTrace?: LatestRouteTrace;
  runtime: {
    configuredStrategy: string;
    activeStrategy: string;
    currentStage: string;
    stageDetail: string;
    selectedProvider?: string;
    selectionReason?: string;
    primaryFailureReason?: string;
    failureReason?: string;
    latestRoute?: RouteTraceSummary;
  };
}

export type LanguageMessage =
  | LanguageResolveMessage
  | LanguageResolveLocalMessage
  | LanguageSwitchMessage
  | LanguageSwitchLocalMessage
  | LanguageStatusMessage
  | DashboardOpenMessage
  | RecipePromoteLocalMessage;

export type LanguageResponse =
  | LanguageResolveResponse
  | LanguageSwitchResponse
  | LanguageStatusResponse
  | DashboardOpenResponse
  | RecipePromoteLocalResponse;

export type LanguageDetectionProbes = DetectionProbeResult[];

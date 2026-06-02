import type { PermissionStatusSummary } from "~/lib/platform/browser/permissions";
import type { ResolvedLanguageEntry, SiteLanguageCapability } from "~/lib/domains/language/types";
import type { ProviderSummary } from "~/lib/support/observability/provider-summary";
import type { DashboardTargetTabState } from "~/lib/platform/storage/state";
import type { getTabSessionState } from "~/lib/platform/runtime/session-state";
import type { TranslationPerformanceDashboardSummary } from "~/lib/support/shared/metrics";

export type SiteClassification = "locale-driven" | "mixed" | "server-region-driven" | "unknown";
export type NoticeAction = "retry-switch" | "open-settings" | "dismiss";
export type TimelineType =
  | "capability-resolved"
  | "recipe-hit"
  | "recipe-miss"
  | "native-switch-attempted"
  | "verify-result"
  | "fallback-selected"
  | "translation-applied";

export interface DashboardQuickAction {
  code: string;
  label: string;
  mode: "native" | "translation";
  active: boolean;
  available: boolean;
  recommended: boolean;
}

export interface DashboardTimelineItem {
  id: string;
  type: TimelineType;
  title: string;
  detail: string;
  createdAt?: string;
}

export interface DashboardNotice {
  id: string;
  title: string;
  detail: string;
  tone: "neutral" | "accent";
  actions: NoticeAction[];
}

export interface DashboardSummary {
  generatedAt: string;
  targetTab: DashboardTargetTabState | null;
  emptyState: {
    title: string;
    detail: string;
  } | null;
  topBar: {
    appTitle: string;
    currentMode: "lite" | "enhanced";
    runtimeMode: string;
    targetTitle: string;
    targetUrl: string;
    lastAnalyzedAt?: string;
  };
  settings: {
    defaultTargetLanguage: string;
    sourceLanguage: string;
    nativeFirst: boolean;
    autoSwitchToDefaultLanguage: boolean;
    showFloatingSwitcher: boolean;
    selectedFallbackProviderId: string;
  };
  pageSummary: {
    pageLanguage: string;
    currentLanguage: string;
    supportedLanguages: Array<{
      code: string;
      label: string;
      available: boolean;
      active: boolean;
    }>;
    capabilitySource: string;
    switchMode: string;
    siteClassification: SiteClassification;
    localeDriven: boolean;
    mixed: boolean;
    serverRegionDriven: boolean;
    lastAnalyzedAt?: string;
  };
  quickActions: {
    currentLanguage: string;
    recommended: DashboardQuickAction[];
    all: DashboardQuickAction[];
  };
  providerSummary: {
    routingMode: string;
    selectedFallbackProvider: string;
    nativeSwitchAvailability: string;
    activeProvider: string;
    providers: ProviderSummary[];
  };
  timeline: DashboardTimelineItem[];
  runtimeSnapshot: {
    capabilityCache: { hits: number; misses: number; entries: number };
    recipeCache: { hits: number; misses: number; entries: number };
    translationCache: { hits: number; misses: number; entries: number };
    runtimeMode: string;
    activeProvider: string;
    siteRecipeDisabled: boolean;
  };
  translationPerformance: TranslationPerformanceDashboardSummary;
  notices: DashboardNotice[];
}

export interface DashboardCapabilitySnapshot {
  targetTab: DashboardTargetTabState | null;
  liveUrl?: string;
  liveTitle?: string;
  capability: SiteLanguageCapability | null;
  entries: ResolvedLanguageEntry[];
  lastAnalyzedAt?: string;
  emptyState: DashboardSummary["emptyState"];
  errorNotice?: DashboardNotice;
  permissionSummary: PermissionStatusSummary;
  activeSession: Awaited<ReturnType<typeof getTabSessionState>>;
}

export interface DashboardNoticeCandidate extends DashboardNotice {
  dismissalScope: string;
}

import type {
  DetectionProbeResult,
  LanguageUiStatus,
  NativeSwitchAttemptResult,
  ResolvedLanguageEntry,
  SiteLanguageCapability,
} from "~/lib/domains/language/types";
import type { DashboardPageRoute } from "~/lib/platform/browser/dashboard-page";
import type { TranslationProgress, TranslationResult } from "~/lib/domains/translation/types";

export interface LanguageResolveMessage {
  type: "language.resolve";
  payload?: {
    forceFresh?: boolean;
  };
}

export interface LanguageResolveLocalMessage {
  type: "language.resolve.local";
  payload?: {
    tabId?: number;
    forceFresh?: boolean;
    useRecipeCache?: boolean;
    suppressPersistence?: boolean;
  };
}

export interface LanguageSwitchMessage {
  type: "language.switch";
  payload: {
    targetLanguage: string;
  };
}

export interface LanguageSwitchLocalMessage {
  type: "language.switch.local";
  payload: {
    targetLanguage: string;
  };
}

export interface LanguageStatusMessage {
  type: "language.status";
  payload: {
    status: LanguageUiStatus;
    targetLanguage?: string;
    detail?: string;
    translationProgress?: TranslationProgress;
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

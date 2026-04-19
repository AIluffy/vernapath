import type {
  DetectionProbeResult,
  LanguageUiStatus,
  NativeSwitchAttemptResult,
  ResolvedLanguageEntry,
  SiteLanguageCapability,
} from "~/lib/language/types";
import type { AiGenerateInput, AiGenerateResult, StoredWebLlmRuntimeState } from "~/lib/ai/types";
import type { DashboardPageRoute } from "~/lib/browser/dashboard-page";
import type {
  ExecutionDispatchResult,
  ExecutionProviderId,
  ExecutionProviderTask,
} from "~/lib/execution-providers/types";
import type {
  TranslationProviderId,
  TranslationProviderContext,
  TranslationProviderStatus,
} from "~/lib/translation/providers/base";
import type {
  LatestRouteTrace,
  TranslationRequest,
  TranslationResult,
} from "~/lib/translation/types";
import type { TabRuntimeSessionState } from "~/lib/runtime/session-state";
import type { ProviderSummary } from "~/lib/observability/provider-summary";
import type { RouteTraceSummary } from "~/lib/translation/route-trace";
import type { RuntimeLogEvent } from "~/lib/shared/logger";
import type { MetricsSnapshot } from "~/lib/shared/metrics";
import type { DebugActionId } from "~/lib/debug/actions";
import type { ExtensionState } from "~/lib/storage/state";
import type { RecipeCacheOptions, SiteRecipeSource } from "~/lib/language/recipe-types";
import type { AiProviderState } from "~/lib/ai/types";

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

export interface TranslationFallbackMessage {
  type: "translation.fallback";
  payload: TranslationRequest & {
    debugAllowedActions?: DebugActionId[];
  };
}

export interface TranslationFallbackLocalMessage {
  type: "translation.fallback.local";
  payload: TranslationRequest & {
    debugAllowedActions?: DebugActionId[];
  };
}

export interface TranslationRestoreMessage {
  type: "translation.restore";
}

export interface TranslationRestoreLocalMessage {
  type: "translation.restore.local";
}

export interface DebugPanelSnapshotMessage {
  type: "debug.panel.snapshot";
  payload?: {
    forceFresh?: boolean;
  };
}

export interface DebugPanelClearPageCachesMessage {
  type: "debug.panel.clear-page-caches";
}

export type OffscreenTaskPayload =
  | {
      task: "execution.provider-task";
      providerId: ExecutionProviderId;
      providerTask: ExecutionProviderTask;
      providerContext?: Partial<TranslationProviderContext>;
    }
  | {
      task: "webllm.get-state";
      model?: string;
    }
  | {
      task: "webllm.initialize" | "webllm.warmup" | "webllm.retry";
      model: string;
    }
  | {
      task: "webllm.unload";
      model?: string;
    }
  | {
      task: "webllm.generate";
      model: string;
      input: AiGenerateInput;
    }
  | {
      task: "execution.translate";
      providerId: ExecutionProviderId;
      sourceLanguage?: string;
      targetLanguage: string;
      text: string;
      providerContext?: Partial<TranslationProviderContext>;
    }
  | {
      task: "execution.translate-batch";
      providerId: ExecutionProviderId;
      sourceLanguage?: string;
      targetLanguage: string;
      texts: string[];
      providerContext?: Partial<TranslationProviderContext>;
    };

export interface OffscreenTaskMessage {
  type: "offscreen.task";
  payload: OffscreenTaskPayload;
}

export interface OffscreenTaskLocalMessage {
  type: "offscreen.task.local";
  payload: OffscreenTaskPayload;
}

export interface StorageLocalProxyMessage {
  type: "storage.local.proxy";
  payload:
    | {
        operation: "get";
        keys?: string | string[] | Record<string, unknown> | null;
      }
    | {
        operation: "set";
        items: Record<string, unknown>;
      }
    | {
        operation: "remove";
        keys: string | string[];
      }
    | {
        operation: "extension-state.patch";
        patch: Partial<ExtensionState>;
      }
    | {
        operation: "tab-session.patch";
        tabId: number;
        patch: Partial<TabRuntimeSessionState>;
      }
    | {
        operation: "tab-session.clear";
        tabId: number;
      }
    | {
        operation: "capability-cache.set";
        url: string;
        capability: SiteLanguageCapability;
        probes?: DetectionProbeResult[];
      }
    | {
        operation: "capability-cache.remove";
        url: string;
      }
    | {
        operation: "capability-cache.clear";
      }
    | {
        operation: "recipe-cache.set";
        url: string;
        capability: SiteLanguageCapability;
        probes: DetectionProbeResult[];
        options?: RecipeCacheOptions & { source?: SiteRecipeSource };
      }
    | {
        operation: "recipe-cache.remove";
        url: string;
      }
    | {
        operation: "recipe-cache.clear";
      }
    | {
        operation: "extension-state.ai-provider.upsert";
        state: AiProviderState;
      }
    | {
        operation: "extension-state.ai-provider.clear";
      };
}

export type ExtensionMessage =
  | LanguageResolveMessage
  | LanguageResolveLocalMessage
  | LanguageSwitchMessage
  | LanguageSwitchLocalMessage
  | LanguageStatusMessage
  | DashboardOpenMessage
  | RecipePromoteLocalMessage
  | TranslationFallbackMessage
  | TranslationFallbackLocalMessage
  | TranslationRestoreMessage
  | TranslationRestoreLocalMessage
  | DebugPanelSnapshotMessage
  | DebugPanelClearPageCachesMessage
  | OffscreenTaskMessage
  | OffscreenTaskLocalMessage
  | StorageLocalProxyMessage;

export interface MessageErrorResponse {
  ok: false;
  type: ExtensionMessage["type"];
  error: string;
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

export interface TranslationFallbackResponse {
  ok: true;
  type: "translation.fallback" | "translation.fallback.local";
  data: LanguageOperationPayload;
}

export interface TranslationRestoreResponse {
  ok: true;
  type: "translation.restore" | "translation.restore.local";
  data: {
    restored: boolean;
  };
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

export interface DebugPanelSnapshotResponse {
  ok: true;
  type: "debug.panel.snapshot";
  data: PageDebugPanelSnapshot;
}

export interface DebugPanelClearPageCachesResponse {
  ok: true;
  type: "debug.panel.clear-page-caches";
  data: PageDebugPanelSnapshot;
}

export type OffscreenTaskResult =
  | {
      task: "execution.provider-task";
      providerId: ExecutionProviderId;
      status: TranslationProviderStatus;
    }
  | {
      task:
        | "webllm.get-state"
        | "webllm.initialize"
        | "webllm.warmup"
        | "webllm.retry"
        | "webllm.unload";
      state: StoredWebLlmRuntimeState;
    }
  | {
      task: "webllm.generate";
      state: StoredWebLlmRuntimeState;
      result: AiGenerateResult;
    }
  | {
      task: "execution.translate" | "execution.translate-batch";
      providerId: ExecutionProviderId;
      result: ExecutionDispatchResult;
    };

export interface OffscreenTaskResponse {
  ok: true;
  type: "offscreen.task" | "offscreen.task.local";
  data: OffscreenTaskResult;
}

export interface StorageLocalProxyResponse {
  ok: true;
  type: "storage.local.proxy";
  data: unknown;
}

export type ExtensionResponse =
  | LanguageResolveResponse
  | LanguageSwitchResponse
  | TranslationFallbackResponse
  | TranslationRestoreResponse
  | LanguageStatusResponse
  | DashboardOpenResponse
  | RecipePromoteLocalResponse
  | DebugPanelSnapshotResponse
  | DebugPanelClearPageCachesResponse
  | OffscreenTaskResponse
  | StorageLocalProxyResponse
  | MessageErrorResponse;

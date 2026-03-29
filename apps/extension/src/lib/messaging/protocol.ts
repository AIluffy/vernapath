import type {
  LanguageUiStatus,
  NativeSwitchAttemptResult,
  ResolvedLanguageEntry,
  SiteLanguageCapability,
} from "~/lib/language/types";
import type { AiGenerateInput, AiGenerateResult, StoredWebLlmRuntimeState } from "~/lib/ai/types";
import type { DashboardPageRoute } from "~/lib/browser/dashboard-page";
import type {
  TranslationProviderId,
  TranslationProviderStatus,
} from "~/lib/translation/providers/base";
import type { TranslationRequest, TranslationResult } from "~/lib/translation/types";

export interface LanguageResolveMessage {
  type: "language.resolve";
  payload?: {
    forceFresh?: boolean;
  };
}

export interface LanguageResolveLocalMessage {
  type: "language.resolve.local";
  payload?: {
    forceFresh?: boolean;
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
  payload: TranslationRequest;
}

export interface TranslationFallbackLocalMessage {
  type: "translation.fallback.local";
  payload: TranslationRequest;
}

export type OffscreenTaskPayload =
  | {
      task: "provider.get-status";
      providerId: "webllm" | "wasm-nmt";
    }
  | {
      task: "provider.initialize";
      providerId: "webllm" | "wasm-nmt";
    }
  | {
      task: "provider.warmup";
      providerId: "webllm";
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
      task: "translation.batch";
      providerId: TranslationProviderId;
      sourceLanguage?: string;
      targetLanguage: string;
      texts: string[];
    };

export interface OffscreenTaskMessage {
  type: "offscreen.task";
  payload: OffscreenTaskPayload;
}

export interface OffscreenTaskLocalMessage {
  type: "offscreen.task.local";
  payload: OffscreenTaskPayload;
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
  | OffscreenTaskMessage
  | OffscreenTaskLocalMessage;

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

export type OffscreenTaskResult =
  | {
      task: "provider.get-status" | "provider.initialize" | "provider.warmup";
      providerId: "webllm" | "wasm-nmt";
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
      task: "translation.batch";
      providerId: TranslationProviderId;
      translatedTexts: string[];
    };

export interface OffscreenTaskResponse {
  ok: true;
  type: "offscreen.task" | "offscreen.task.local";
  data: OffscreenTaskResult;
}

export type ExtensionResponse =
  | LanguageResolveResponse
  | LanguageSwitchResponse
  | TranslationFallbackResponse
  | LanguageStatusResponse
  | DashboardOpenResponse
  | RecipePromoteLocalResponse
  | OffscreenTaskResponse
  | MessageErrorResponse;

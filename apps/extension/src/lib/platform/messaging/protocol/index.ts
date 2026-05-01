import type { DebugMessage, DebugProviderModelsResponse, DebugResponse } from "./debug";
import type {
  DashboardOpenResponse,
  LanguageMessage,
  LanguageResolveResponse,
  LanguageStatusResponse,
  LanguageSwitchResponse,
  RecipePromoteLocalResponse,
} from "./language";
import type { OffscreenMessage, OffscreenTaskResponse } from "./offscreen";
import type { StorageLocalProxyMessage, StorageLocalProxyResponse } from "./storage";
import type { TranslationMessage, TranslationResponse } from "./translation";

export type { DebugProviderModelsResponse } from "./debug";
export * from "./debug";
export * from "./language";
export * from "./offscreen";
export * from "./storage";
export * from "./translation";

export type ExtensionMessage =
  | LanguageMessage
  | TranslationMessage
  | DebugMessage
  | OffscreenMessage
  | StorageLocalProxyMessage;

export interface MessageErrorResponse {
  ok: false;
  type: ExtensionMessage["type"];
  error: string;
}

export type ExtensionResponse =
  | LanguageResolveResponse
  | LanguageSwitchResponse
  | LanguageStatusResponse
  | DashboardOpenResponse
  | RecipePromoteLocalResponse
  | TranslationResponse
  | DebugResponse
  | DebugProviderModelsResponse
  | OffscreenTaskResponse
  | StorageLocalProxyResponse
  | MessageErrorResponse;

import type {
  DashboardOpenResponse,
  LanguageMessage,
  LanguageResolveResponse,
  LanguageStatusResponse,
  LanguageSwitchResponse,
  RecipePromoteLocalResponse,
} from "./language";
import type { OffscreenMessage, OffscreenTaskResponse } from "./offscreen";
import type { ProviderModelsMessage, ProviderModelsResponse } from "./provider-models";
import type { StorageLocalProxyMessage, StorageLocalProxyResponse } from "./storage";
import type { TranslationMessage, TranslationResponse } from "./translation";

export * from "./language";
export * from "./offscreen";
export * from "./provider-models";
export * from "./storage";
export * from "./translation";

export type ExtensionMessage =
  | LanguageMessage
  | TranslationMessage
  | OffscreenMessage
  | ProviderModelsMessage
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
  | ProviderModelsResponse
  | OffscreenTaskResponse
  | StorageLocalProxyResponse
  | MessageErrorResponse;

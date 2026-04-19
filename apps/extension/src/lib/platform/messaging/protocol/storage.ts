import type { AiProviderState } from "~/lib/domains/ai/types";
import type { DetectionProbeResult, SiteLanguageCapability } from "~/lib/domains/language/types";
import type { RecipeCacheOptions, SiteRecipeSource } from "~/lib/domains/language/recipe-types";
import type { TabRuntimeSessionState } from "~/lib/platform/runtime/session-state";
import type { ExtensionState } from "~/lib/platform/storage/state";

export type StorageGetKeys = string | string[] | Record<string, unknown> | null | undefined;
export type StorageRemoveKeys = string | string[];
export type StorageItems = Record<string, unknown>;

export interface StorageLocalGetCommand {
  operation: "get";
  keys?: StorageGetKeys;
}

export interface StorageLocalSetCommand {
  operation: "set";
  items: StorageItems;
}

export interface StorageLocalRemoveCommand {
  operation: "remove";
  keys: StorageRemoveKeys;
}

export interface ExtensionStatePatchCommand {
  operation: "extension-state.patch";
  patch: Partial<ExtensionState>;
}

export interface ExtensionStateUpdateCommand {
  operation: "extension-state.update";
  patch: Partial<ExtensionState>;
}

export interface TabSessionPatchCommand {
  operation: "tab-session.patch";
  tabId: number;
  patch: Partial<TabRuntimeSessionState>;
}

export interface TabSessionUpdateCommand {
  operation: "tab-session.update";
  tabId: number;
  patch: Partial<TabRuntimeSessionState>;
}

export interface TabSessionClearCommand {
  operation: "tab-session.clear";
  tabId: number;
}

export interface CapabilityCacheSetCommand {
  operation: "capability-cache.set";
  url: string;
  capability: SiteLanguageCapability;
  probes?: DetectionProbeResult[];
}

export interface CapabilityCacheUpsertCommand {
  operation: "capability-cache.upsert";
  url: string;
  capability: SiteLanguageCapability;
  probes?: DetectionProbeResult[];
}

export interface CapabilityCacheRemoveCommand {
  operation: "capability-cache.remove";
  url: string;
}

export interface CapabilityCacheClearCommand {
  operation: "capability-cache.clear";
}

export interface RecipeCacheSetCommand {
  operation: "recipe-cache.set";
  url: string;
  capability: SiteLanguageCapability;
  probes: DetectionProbeResult[];
  options?: RecipeCacheOptions & { source?: SiteRecipeSource };
}

export interface RecipeCacheUpsertCommand {
  operation: "recipe-cache.upsert";
  url: string;
  capability: SiteLanguageCapability;
  probes: DetectionProbeResult[];
  options?: RecipeCacheOptions & { source?: SiteRecipeSource };
}

export interface RecipeCacheRemoveCommand {
  operation: "recipe-cache.remove";
  url: string;
}

export interface RecipeCacheClearCommand {
  operation: "recipe-cache.clear";
}

export interface AiProviderStateUpsertCompatCommand {
  operation: "extension-state.ai-provider.upsert";
  state: AiProviderState;
}

export interface AiProviderStateClearCompatCommand {
  operation: "extension-state.ai-provider.clear";
}

export interface AiProviderStateUpsertCommand {
  operation: "ai-provider-state.upsert";
  state: AiProviderState;
}

export interface AiProviderStateClearCommand {
  operation: "ai-provider-state.clear";
}

export type StorageLocalProxyCompatibilityCommand =
  | StorageLocalGetCommand
  | StorageLocalSetCommand
  | StorageLocalRemoveCommand
  | ExtensionStatePatchCommand
  | TabSessionPatchCommand
  | CapabilityCacheSetCommand
  | RecipeCacheSetCommand
  | AiProviderStateUpsertCompatCommand
  | AiProviderStateClearCompatCommand;

export type StorageLocalProxySemanticCommand =
  | ExtensionStateUpdateCommand
  | TabSessionUpdateCommand
  | TabSessionClearCommand
  | CapabilityCacheUpsertCommand
  | CapabilityCacheRemoveCommand
  | CapabilityCacheClearCommand
  | RecipeCacheUpsertCommand
  | RecipeCacheRemoveCommand
  | RecipeCacheClearCommand
  | AiProviderStateUpsertCommand
  | AiProviderStateClearCommand;

export type StorageLocalProxyPayload =
  | StorageLocalProxyCompatibilityCommand
  | StorageLocalProxySemanticCommand;

export interface StorageLocalProxyMessage {
  type: "storage.local.proxy";
  payload: StorageLocalProxyPayload;
}

export interface StorageLocalProxyResponse {
  ok: true;
  type: "storage.local.proxy";
  data: unknown;
}

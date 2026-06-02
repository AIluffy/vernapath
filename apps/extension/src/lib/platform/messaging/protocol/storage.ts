import type { AiProviderState } from "~/lib/domains/ai/types";
import type { DetectionProbeResult, SiteLanguageCapability } from "~/lib/domains/language/types";
import type { RecipeCacheOptions, SiteRecipeSource } from "~/lib/domains/language/recipe-types";
import type { TabRuntimeSessionState } from "~/lib/platform/runtime/session-state";
import type { ExtensionState } from "~/lib/platform/storage/state";

export type StorageGetKeys = string | string[] | Record<string, unknown> | null | undefined;
export type StorageRemoveKeys = string | string[];
export type StorageItems = Record<string, unknown>;

interface StorageLocalGetCommand {
  operation: "get";
  keys?: StorageGetKeys;
}

interface StorageLocalSetCommand {
  operation: "set";
  items: StorageItems;
}

interface StorageLocalRemoveCommand {
  operation: "remove";
  keys: StorageRemoveKeys;
}

interface ExtensionStatePatchCommand {
  operation: "extension-state.patch";
  patch: Partial<ExtensionState>;
}

interface ExtensionStateUpdateCommand {
  operation: "extension-state.update";
  patch: Partial<ExtensionState>;
}

interface TabSessionPatchCommand {
  operation: "tab-session.patch";
  tabId: number;
  patch: Partial<TabRuntimeSessionState>;
}

interface TabSessionUpdateCommand {
  operation: "tab-session.update";
  tabId: number;
  patch: Partial<TabRuntimeSessionState>;
}

interface TabSessionClearCommand {
  operation: "tab-session.clear";
  tabId: number;
}

interface CapabilityCacheSetCommand {
  operation: "capability-cache.set";
  url: string;
  capability: SiteLanguageCapability;
  probes?: DetectionProbeResult[];
}

interface CapabilityCacheUpsertCommand {
  operation: "capability-cache.upsert";
  url: string;
  capability: SiteLanguageCapability;
  probes?: DetectionProbeResult[];
}

interface CapabilityCacheRemoveCommand {
  operation: "capability-cache.remove";
  url: string;
}

interface CapabilityCacheClearCommand {
  operation: "capability-cache.clear";
}

interface RecipeCacheSetCommand {
  operation: "recipe-cache.set";
  url: string;
  capability: SiteLanguageCapability;
  probes: DetectionProbeResult[];
  options?: RecipeCacheOptions & { source?: SiteRecipeSource };
}

interface RecipeCacheUpsertCommand {
  operation: "recipe-cache.upsert";
  url: string;
  capability: SiteLanguageCapability;
  probes: DetectionProbeResult[];
  options?: RecipeCacheOptions & { source?: SiteRecipeSource };
}

interface RecipeCacheRemoveCommand {
  operation: "recipe-cache.remove";
  url: string;
}

interface RecipeCacheClearCommand {
  operation: "recipe-cache.clear";
}

interface AiProviderStateUpsertCompatCommand {
  operation: "extension-state.ai-provider.upsert";
  state: AiProviderState;
}

interface AiProviderStateClearCompatCommand {
  operation: "extension-state.ai-provider.clear";
}

export interface AiProviderStateUpsertCommand {
  operation: "ai-provider-state.upsert";
  state: AiProviderState;
}

export interface AiProviderStateClearCommand {
  operation: "ai-provider-state.clear";
}

type StorageLocalProxyCompatibilityCommand =
  | StorageLocalGetCommand
  | StorageLocalSetCommand
  | StorageLocalRemoveCommand
  | ExtensionStatePatchCommand
  | TabSessionPatchCommand
  | CapabilityCacheSetCommand
  | RecipeCacheSetCommand
  | AiProviderStateUpsertCompatCommand
  | AiProviderStateClearCompatCommand;

type StorageLocalProxySemanticCommand =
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

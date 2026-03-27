import type { AiProviderId, AiProviderState } from "~/modules/ai/types";
import type { ProviderState } from "~/modules/translation/providers/base";
import type { CachedSiteCapabilityEntry } from "~/modules/language/capability-cache";
import type { SiteLanguageRecipe } from "~/modules/language/recipe-types";
import type { StoredWebLlmRuntimeState } from "~/modules/ai/runtime/webllm-runtime";
import type { StoredWasmNmtRuntimeState } from "~/modules/translation/providers/wasm-nmt-runtime";
import type { CachedTranslationResultEntry } from "~/modules/translation/cache";
import type { MetricsSnapshot } from "~/modules/shared/metrics";
import type { RuntimeLogEvent } from "~/modules/shared/logger";
import type { TabRuntimeSessionState } from "~/modules/runtime/session-state";
import type { RuntimeModeState } from "~/modules/runtime/mode-manager";
import { STORAGE_KEYS } from "~/modules/storage/keys";

export interface ProviderStateSnapshot {
  id: string;
  state: ProviderState;
}

export interface RecentProviderSummary {
  generatedAt: string;
  activeTabUrl?: string;
  nativeSupported: boolean;
  fallbackAvailable: boolean;
  providers: ProviderStateSnapshot[];
}

export interface ExtensionState {
  lightweightMode: boolean;
  recentProviderSummary?: RecentProviderSummary;
  aiProviderStates?: Partial<Record<AiProviderId, AiProviderState>>;
  webllmRuntimeState?: StoredWebLlmRuntimeState;
  wasmNmtRuntimeState?: StoredWasmNmtRuntimeState;
  runtimeModeState?: RuntimeModeState;
}

export const DEFAULT_EXTENSION_STATE: ExtensionState = {
  lightweightMode: true,
};

export async function getExtensionState(): Promise<ExtensionState> {
  const stored = await browser.storage.local.get(STORAGE_KEYS.state);

  return {
    ...DEFAULT_EXTENSION_STATE,
    ...(stored[STORAGE_KEYS.state] as Partial<ExtensionState> | undefined),
  };
}

export async function updateExtensionState(
  patch: Partial<ExtensionState>,
): Promise<ExtensionState> {
  const nextState = {
    ...(await getExtensionState()),
    ...patch,
  };

  await browser.storage.local.set({
    [STORAGE_KEYS.state]: nextState,
  });

  return nextState;
}

export async function setLightweightMode(lightweightMode: boolean): Promise<ExtensionState> {
  return updateExtensionState({ lightweightMode });
}

export async function storeRecentProviderSummary(
  recentProviderSummary: RecentProviderSummary,
): Promise<ExtensionState> {
  return updateExtensionState({ recentProviderSummary });
}

export async function getStoredCapabilityCache(): Promise<
  Record<string, CachedSiteCapabilityEntry>
> {
  const stored = await browser.storage.local.get(STORAGE_KEYS.capabilityCache);
  return (
    (stored[STORAGE_KEYS.capabilityCache] as
      | Record<string, CachedSiteCapabilityEntry>
      | undefined) ?? {}
  );
}

export async function setStoredCapabilityCache(
  capabilityCache: Record<string, CachedSiteCapabilityEntry>,
): Promise<void> {
  await browser.storage.local.set({
    [STORAGE_KEYS.capabilityCache]: capabilityCache,
  });
}

export async function getStoredRecipeCache(): Promise<Record<string, SiteLanguageRecipe>> {
  const stored = await browser.storage.local.get(STORAGE_KEYS.recipeCache);
  return (stored[STORAGE_KEYS.recipeCache] as Record<string, SiteLanguageRecipe> | undefined) ?? {};
}

export async function setStoredRecipeCache(
  recipeCache: Record<string, SiteLanguageRecipe>,
): Promise<void> {
  await browser.storage.local.set({
    [STORAGE_KEYS.recipeCache]: recipeCache,
  });
}

export async function getStoredWebLlmRuntimeState(): Promise<StoredWebLlmRuntimeState | null> {
  return (await getExtensionState()).webllmRuntimeState ?? null;
}

export async function setStoredWebLlmRuntimeState(
  webllmRuntimeState: StoredWebLlmRuntimeState,
): Promise<ExtensionState> {
  return updateExtensionState({ webllmRuntimeState });
}

export async function getStoredWasmNmtRuntimeState(): Promise<StoredWasmNmtRuntimeState | null> {
  return (await getExtensionState()).wasmNmtRuntimeState ?? null;
}

export async function setStoredWasmNmtRuntimeState(
  wasmNmtRuntimeState: StoredWasmNmtRuntimeState,
): Promise<ExtensionState> {
  return updateExtensionState({ wasmNmtRuntimeState });
}

export async function getStoredTranslationCache(): Promise<
  Record<string, CachedTranslationResultEntry>
> {
  const stored = await browser.storage.local.get(STORAGE_KEYS.translationCache);
  return (
    (stored[STORAGE_KEYS.translationCache] as
      | Record<string, CachedTranslationResultEntry>
      | undefined) ?? {}
  );
}

export async function setStoredTranslationCache(
  translationCache: Record<string, CachedTranslationResultEntry>,
): Promise<void> {
  await browser.storage.local.set({
    [STORAGE_KEYS.translationCache]: translationCache,
  });
}

export async function getStoredMetrics(): Promise<MetricsSnapshot | null> {
  const stored = await browser.storage.local.get(STORAGE_KEYS.metrics);
  return (stored[STORAGE_KEYS.metrics] as MetricsSnapshot | undefined) ?? null;
}

export async function setStoredMetrics(metrics: MetricsSnapshot): Promise<void> {
  await browser.storage.local.set({
    [STORAGE_KEYS.metrics]: metrics,
  });
}

export async function getStoredRecentLogs(): Promise<RuntimeLogEvent[]> {
  const stored = await browser.storage.local.get(STORAGE_KEYS.logs);
  return (stored[STORAGE_KEYS.logs] as RuntimeLogEvent[] | undefined) ?? [];
}

export async function setStoredRecentLogs(logs: RuntimeLogEvent[]): Promise<void> {
  await browser.storage.local.set({
    [STORAGE_KEYS.logs]: logs,
  });
}

export async function getStoredTabSessionStates(): Promise<Record<string, TabRuntimeSessionState>> {
  const stored = await browser.storage.local.get(STORAGE_KEYS.tabSessionState);
  return (
    (stored[STORAGE_KEYS.tabSessionState] as Record<string, TabRuntimeSessionState> | undefined) ??
    {}
  );
}

export async function setStoredTabSessionStates(
  sessions: Record<string, TabRuntimeSessionState>,
): Promise<void> {
  await browser.storage.local.set({
    [STORAGE_KEYS.tabSessionState]: sessions,
  });
}

export async function clearStoredTabSessionStates(): Promise<void> {
  await browser.storage.local.remove(STORAGE_KEYS.tabSessionState);
}

export async function clearStoredProviderStates(): Promise<ExtensionState> {
  return updateExtensionState({
    aiProviderStates: undefined,
    webllmRuntimeState: undefined,
    wasmNmtRuntimeState: undefined,
    runtimeModeState: undefined,
  });
}

import type { AppSettingsSummary } from "./app-settings-types";
import { getAppSettingsSummary } from "./app-settings-summary-builder";

type RuntimeActionsModule = typeof import("~/lib/support/observability/runtime-actions");

async function loadRuntimeActions(): Promise<RuntimeActionsModule> {
  return import("~/lib/support/observability/runtime-actions");
}

export async function initializeWebLlmProvider(): Promise<AppSettingsSummary> {
  const { initializeWebLlm } = await loadRuntimeActions();
  await initializeWebLlm();
  return getAppSettingsSummary();
}

export async function connectWebLlmProvider(): Promise<AppSettingsSummary> {
  const { connectWebLlm } = await loadRuntimeActions();
  await connectWebLlm();
  return getAppSettingsSummary();
}

export async function warmupWebLlmProvider(): Promise<AppSettingsSummary> {
  const { warmupWebLlm } = await loadRuntimeActions();
  await warmupWebLlm();
  return getAppSettingsSummary();
}

export async function retryWebLlmProvider(): Promise<AppSettingsSummary> {
  const { retryWebLlm } = await loadRuntimeActions();
  await retryWebLlm();
  return getAppSettingsSummary();
}

export async function cancelWebLlmProvider(): Promise<AppSettingsSummary> {
  const { cancelWebLlm } = await loadRuntimeActions();
  await cancelWebLlm();
  return getAppSettingsSummary();
}

export async function initializeWasmNmtProvider(): Promise<AppSettingsSummary> {
  const { initializeWasmNmt } = await loadRuntimeActions();
  await initializeWasmNmt();
  return getAppSettingsSummary();
}

export async function connectWasmNmtProvider(): Promise<AppSettingsSummary> {
  const { connectWasmNmt } = await loadRuntimeActions();
  await connectWasmNmt();
  return getAppSettingsSummary();
}

export async function retryWasmNmtProvider(): Promise<AppSettingsSummary> {
  const { retryWasmNmt } = await loadRuntimeActions();
  await retryWasmNmt();
  return getAppSettingsSummary();
}

export async function clearWasmNmtCachesAction(): Promise<AppSettingsSummary> {
  const { clearWasmNmtCaches } = await loadRuntimeActions();
  await clearWasmNmtCaches();
  return getAppSettingsSummary();
}

export async function resetCapabilityCacheAction(): Promise<AppSettingsSummary> {
  const { runResetCapabilityCache } = await loadRuntimeActions();
  await runResetCapabilityCache();
  return getAppSettingsSummary();
}

export async function resetRecipeCacheAction(): Promise<AppSettingsSummary> {
  const { runResetRecipeCache } = await loadRuntimeActions();
  await runResetRecipeCache();
  return getAppSettingsSummary();
}

export async function resetTranslationCacheAction(): Promise<AppSettingsSummary> {
  const { runResetTranslationCache } = await loadRuntimeActions();
  await runResetTranslationCache();
  return getAppSettingsSummary();
}

export async function resetProviderStatesAction(): Promise<AppSettingsSummary> {
  const { runResetProviderStates } = await loadRuntimeActions();
  await runResetProviderStates();
  return getAppSettingsSummary();
}

export async function resetAllSettingsAction(): Promise<AppSettingsSummary> {
  const { runResetAllSettings } = await loadRuntimeActions();
  await runResetAllSettings();
  return getAppSettingsSummary();
}

export async function openCurrentPageLauncherHint(): Promise<{
  summary: AppSettingsSummary;
  message: string;
}> {
  const { openCurrentPageLanguageSwitcherHint } = await loadRuntimeActions();
  const message = await openCurrentPageLanguageSwitcherHint();
  return {
    summary: await getAppSettingsSummary(),
    message,
  };
}

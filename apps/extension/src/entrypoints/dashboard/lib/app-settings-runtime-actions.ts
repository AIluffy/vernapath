import {
  cancelWebLlm,
  clearWasmNmtCaches,
  connectWasmNmt,
  connectWebLlm,
  initializeWasmNmt,
  initializeWebLlm,
  openCurrentPageLanguageSwitcherHint,
  retryWasmNmt,
  retryWebLlm,
  runResetAllSettings,
  runResetCapabilityCache,
  runResetProviderStates,
  runResetRecipeCache,
  runResetTranslationCache,
  warmupWebLlm,
} from "~/lib/support/observability/runtime-actions";
import type { AppSettingsSummary } from "./app-settings-types";
import { getAppSettingsSummary } from "./app-settings-summary-builder";

export async function initializeWebLlmProvider(): Promise<AppSettingsSummary> {
  await initializeWebLlm();
  return getAppSettingsSummary();
}

export async function connectWebLlmProvider(): Promise<AppSettingsSummary> {
  await connectWebLlm();
  return getAppSettingsSummary();
}

export async function warmupWebLlmProvider(): Promise<AppSettingsSummary> {
  await warmupWebLlm();
  return getAppSettingsSummary();
}

export async function retryWebLlmProvider(): Promise<AppSettingsSummary> {
  await retryWebLlm();
  return getAppSettingsSummary();
}

export async function cancelWebLlmProvider(): Promise<AppSettingsSummary> {
  await cancelWebLlm();
  return getAppSettingsSummary();
}

export async function initializeWasmNmtProvider(): Promise<AppSettingsSummary> {
  await initializeWasmNmt();
  return getAppSettingsSummary();
}

export async function connectWasmNmtProvider(): Promise<AppSettingsSummary> {
  await connectWasmNmt();
  return getAppSettingsSummary();
}

export async function retryWasmNmtProvider(): Promise<AppSettingsSummary> {
  await retryWasmNmt();
  return getAppSettingsSummary();
}

export async function clearWasmNmtCachesAction(): Promise<AppSettingsSummary> {
  await clearWasmNmtCaches();
  return getAppSettingsSummary();
}

export async function resetCapabilityCacheAction(): Promise<AppSettingsSummary> {
  await runResetCapabilityCache();
  return getAppSettingsSummary();
}

export async function resetRecipeCacheAction(): Promise<AppSettingsSummary> {
  await runResetRecipeCache();
  return getAppSettingsSummary();
}

export async function resetTranslationCacheAction(): Promise<AppSettingsSummary> {
  await runResetTranslationCache();
  return getAppSettingsSummary();
}

export async function resetProviderStatesAction(): Promise<AppSettingsSummary> {
  await runResetProviderStates();
  return getAppSettingsSummary();
}

export async function resetAllSettingsAction(): Promise<AppSettingsSummary> {
  await runResetAllSettings();
  return getAppSettingsSummary();
}

export async function openCurrentPageLauncherHint(): Promise<{
  summary: AppSettingsSummary;
  message: string;
}> {
  const message = await openCurrentPageLanguageSwitcherHint();
  return {
    summary: await getAppSettingsSummary(),
    message,
  };
}

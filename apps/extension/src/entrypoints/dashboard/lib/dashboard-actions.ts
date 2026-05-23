import { removeCachedCapability } from "~/lib/domains/language/capability-cache";
import { invalidateRecipe } from "~/lib/domains/language/recipe-cache";
import type { LanguageResolvePayload } from "~/lib/platform/messaging/protocol";
import { sendTabMessage } from "~/lib/platform/messaging/rpc";
import { switchLanguageForTab } from "~/lib/platform/messaging/tab-language-runtime";
import { clearRuntimeModeOverride } from "~/lib/platform/runtime/mode-manager";
import { getLiveDashboardTargetTab } from "~/lib/platform/runtime/dashboard-target";
import { updateTabSessionState } from "~/lib/platform/runtime/session-state";
import {
  dismissDashboardNotice as persistDismissedDashboardNotice,
  setLightweightMode,
} from "~/lib/platform/storage/state";
import {
  createRecipeSiteHost,
  disableRecipeForHost,
  enableRecipeForHost,
  setDefaultMode,
  setStartupMode,
} from "~/lib/domains/settings/store";
import { clearTranslationCacheScope } from "~/lib/domains/translation/cache";
import { setSelectedFallbackProvider } from "~/lib/domains/translation/settings-store";
import {
  buildNoticeScope,
  getDashboardSummary,
  type DashboardSummary,
} from "./dashboard-summary-builder";

export async function refreshCurrentPageAnalysis(): Promise<DashboardSummary> {
  return getDashboardSummary({ forceFresh: true });
}

export async function runQuickLanguageAction(code: string): Promise<DashboardSummary> {
  const target = await getLiveDashboardTargetTab();
  if (!target?.stored || !target.liveTab?.id || !target.analyzable) {
    return getDashboardSummary();
  }

  await switchLanguageForTab(
    {
      tabId: target.liveTab.id,
      url: target.liveTab.url ?? target.stored.url,
      title: target.liveTab.title ?? target.stored.title,
    },
    code,
  );

  return getDashboardSummary({ forceFresh: true });
}

export async function rerunNativeSwitchTest(): Promise<DashboardSummary> {
  const summary = await getDashboardSummary();
  const targetCode =
    summary.quickActions.recommended[0]?.code ??
    summary.quickActions.all.find((entry) => !entry.active)?.code;

  if (!targetCode) {
    return summary;
  }

  return runQuickLanguageAction(targetCode);
}

export async function clearCurrentPageCaches(): Promise<DashboardSummary> {
  const target = await getLiveDashboardTargetTab();
  const url = target?.liveTab?.url ?? target?.stored.url;
  if (!target?.stored || !url) {
    return getDashboardSummary();
  }

  await Promise.all([
    removeCachedCapability(url),
    invalidateRecipe(url),
    clearTranslationCacheScope(url),
    updateTabSessionState(target.stored.tabId, {
      url,
      title: target.liveTab?.title ?? target.stored.title,
      lastCapability: undefined,
      lastCapabilityAt: undefined,
    }),
  ]);

  return getDashboardSummary({ forceFresh: true });
}

export async function disableRecipeForSite(): Promise<DashboardSummary> {
  const target = await getLiveDashboardTargetTab();
  const url = target?.liveTab?.url ?? target?.stored.url;
  const host = url ? createRecipeSiteHost(url) : null;

  if (!url || !host) {
    return getDashboardSummary();
  }

  await disableRecipeForHost(host);
  await invalidateRecipe(url);
  await removeCachedCapability(url);

  return getDashboardSummary({ forceFresh: true });
}

export async function promoteCurrentRecipe(): Promise<DashboardSummary> {
  const target = await getLiveDashboardTargetTab();
  const url = target?.liveTab?.url ?? target?.stored.url;
  const host = url ? createRecipeSiteHost(url) : null;
  if (!target?.stored || !target.liveTab?.id || !url) {
    return getDashboardSummary();
  }

  if (host) {
    await enableRecipeForHost(host);
  }

  const response = await sendTabMessage(target.liveTab.id, {
    type: "recipe.promote.local",
  });
  if (!response.ok) {
    throw new Error(response.error);
  }

  const data = response.data as LanguageResolvePayload;
  await updateTabSessionState(target.liveTab.id, {
    url,
    title: target.liveTab.title ?? target.stored.title,
    lastCapability: data.capability,
    lastCapabilityAt: new Date().toISOString(),
  });

  return getDashboardSummary({ forceFresh: true });
}

export async function dismissDashboardNotice(noticeId: string): Promise<DashboardSummary> {
  const target = await getLiveDashboardTargetTab();
  const scope = buildNoticeScope(
    target?.stored ?? null,
    target?.liveTab?.url ?? target?.stored?.url,
  );
  if (scope) {
    await persistDismissedDashboardNotice(noticeId, scope);
  }
  return getDashboardSummary();
}

export async function switchToLiteMode(): Promise<DashboardSummary> {
  await Promise.all([
    setLightweightMode(true),
    setDefaultMode("lite"),
    setStartupMode("lite"),
    setSelectedFallbackProvider("wasm-nmt"),
  ]);
  await clearRuntimeModeOverride();

  return getDashboardSummary();
}

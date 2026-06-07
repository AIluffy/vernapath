import { switchLanguageForTab } from "~/lib/platform/messaging/tab-language-runtime";
import { getLiveDashboardTargetTab } from "~/lib/platform/runtime/dashboard-target";
import { dismissDashboardNotice as persistDismissedDashboardNotice } from "~/lib/platform/storage/state";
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

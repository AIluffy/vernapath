import type { AppSettingsSummary } from "./app-settings-summary";
import type { DashboardTranslator } from "./dashboard-i18n";

export function createReadinessLabel(
  summary: AppSettingsSummary,
  i18n: DashboardTranslator,
): string | undefined {
  const blockedCount = summary.runtime.releaseChecklist.filter(
    (item) => item.status === "blocked",
  ).length;
  if (blockedCount > 0) {
    return i18n.t(
      blockedCount === 1
        ? "settings.readiness.environmentIssue"
        : "settings.readiness.environmentIssues",
      { count: blockedCount },
    );
  }

  const reviewCount = summary.runtime.releaseChecklist.filter(
    (item) => item.status === "needs-review",
  ).length;
  if (reviewCount > 0) {
    return i18n.t(
      reviewCount === 1 ? "settings.readiness.runtimeCheck" : "settings.readiness.runtimeChecks",
      { count: reviewCount },
    );
  }

  const readyProviders = summary.providers.filter((provider) => provider.state === "ready").length;
  return readyProviders > 0
    ? i18n.t(
        readyProviders === 1
          ? "settings.readiness.providerReady"
          : "settings.readiness.providersReady",
        { count: readyProviders },
      )
    : undefined;
}

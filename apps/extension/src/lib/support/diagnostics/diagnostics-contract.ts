import type { ProviderSummary } from "../observability/provider-summary";
import type { RouteTraceSummary } from "~/lib/domains/translation/route-trace";
import type { RuntimeLogEvent } from "../shared/logger";

export interface DashboardDiagnosticsInput {
  recentErrors: RuntimeLogEvent[];
  providers: ProviderSummary[];
  latestRoute?: RouteTraceSummary | null;
  runtimeMode: string;
  startupMode: string;
  browserFamily: string;
  currentPageUrl?: string;
  permissionStatus?: string;
  cacheStats: {
    capabilityEntries: number;
    recipeEntries: number;
    translationEntries: number;
  };
}

export interface DiagnosticsProviderSummary {
  id: ProviderSummary["id"];
  name: string;
  state: ProviderSummary["state"];
  providerClass: string;
  readinessSentence: string;
  nextAction: string;
  supportingDetail: string;
  badges: string[];
  configuration: ProviderSummary["configuration"];
}

export interface DashboardRuntimeDiagnostics {
  latestRoute: string;
  selectedProvider?: string;
  selectionReason?: string;
  primaryFailureReason?: string;
  failureReason?: string;
  supportingDetail?: string;
  runtimeMode: string;
  startupMode: string;
  browserFamily: string;
  currentPageUrl: string;
  permissionStatus: string;
}

export interface DashboardDiagnosticsSummary {
  recentErrors: DashboardDiagnosticsInput["recentErrors"];
  providerSummary: DiagnosticsProviderSummary[];
  runtimeSummary: DashboardRuntimeDiagnostics;
  cacheStats: Array<{ key: string; value: string }>;
}

export function buildDiagnosticsSummary(
  input: DashboardDiagnosticsInput,
): DashboardDiagnosticsSummary {
  return {
    recentErrors: input.recentErrors.filter(
      (event) => event.level === "warn" || event.level === "error",
    ),
    providerSummary: input.providers.map((provider) => ({
      id: provider.id,
      name: provider.name,
      state: provider.state,
      providerClass: provider.providerClass,
      readinessSentence: provider.readinessSentence,
      nextAction: provider.nextAction,
      supportingDetail: provider.supportingDetail,
      badges: provider.badges,
      configuration: provider.configuration,
    })),
    runtimeSummary: {
      latestRoute:
        input.latestRoute?.latestRoute ??
        "No provider decision has been recorded for this page yet.",
      selectedProvider: input.latestRoute?.selectedProvider,
      selectionReason: input.latestRoute?.selectionReason,
      primaryFailureReason: input.latestRoute?.primaryFailureReason,
      failureReason: input.latestRoute?.failureReason,
      supportingDetail: input.latestRoute?.supportingDetail,
      runtimeMode: input.runtimeMode,
      startupMode: input.startupMode,
      browserFamily: input.browserFamily,
      currentPageUrl: input.currentPageUrl ?? "Unavailable",
      permissionStatus: input.permissionStatus ?? "Ready",
    },
    cacheStats: [
      { key: "Capability Cache", value: `${input.cacheStats.capabilityEntries} entries` },
      { key: "Recipe Cache", value: `${input.cacheStats.recipeEntries} entries` },
      { key: "Translation Cache", value: `${input.cacheStats.translationEntries} entries` },
    ],
  };
}

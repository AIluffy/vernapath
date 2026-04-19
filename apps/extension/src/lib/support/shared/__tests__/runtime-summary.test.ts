import { describe, expect, it } from "vite-plus/test";
import {
  buildDiagnosticsSummary,
  type DashboardDiagnosticsInput,
} from "~/lib/support/diagnostics/diagnostics-contract";
import type { ProviderSummary } from "~/lib/support/observability/provider-summary";
import type { RouteTraceSummary } from "~/lib/domains/translation/route-trace";

function createProviderSummary(overrides: Partial<ProviderSummary> = {}): ProviderSummary {
  return {
    id: "gateway",
    kind: "provider",
    role: "Remote gateway fallback",
    name: "AI Gateway",
    state: "unavailable",
    description: "Remote gateway fallback.",
    detail:
      "Remote fallback. Page text may leave your device. Add a gateway/base URL and model before enabling this provider.",
    supportingDetail: "Transport http-api. Base URL missing. Model missing.",
    readinessSentence: "AI Gateway is setup required before it can join fallback routing.",
    actionLabel: "Configure provider",
    nextAction: "Add a gateway/base URL and model, then enable the provider.",
    providerClass: "Gateway",
    supported: true,
    pairSupported: true,
    pairSupportReason: "Current pair is supported.",
    level: 2,
    isEnabled: true,
    isRemote: true,
    fallbackEligible: true,
    isSelectedProvider: false,
    transport: "http-api",
    supportedTransports: ["http-api"],
    recommendedTransport: "http-api",
    setupRequirements: [],
    badges: ["Gateway"],
    safetyNotes: ["Page text may leave your device."],
    configuration: {
      enabled: true,
      transport: "http-api",
      baseUrl: "",
      model: "",
      canConfigureTransport: false,
      canConfigureBaseUrl: true,
      canConfigureModel: true,
    },
    ...overrides,
  };
}

function createRouteSummary(overrides: Partial<RouteTraceSummary> = {}): RouteTraceSummary {
  return {
    latestRoute: "AI Gateway won the latest route because it was the only ready provider.",
    mainExplanation: "AI Gateway won the latest route because it was the only ready provider.",
    selectedProvider: "AI Gateway",
    selectionReason: "AI Gateway stayed eligible after local providers were skipped.",
    failureReason: "WebLLM was unsupported here.",
    primaryFailureReason: "WebLLM was unsupported here.",
    supportingDetail: "Transport http-api. Model gpt-4.1-mini.",
    attempts: [
      {
        providerId: "webllm",
        providerLabel: "WebLLM",
        reasonCode: "unsupported",
        humanReadable: "WebLLM was unsupported here, so the route skipped it.",
        supportingDetail: "Browser runtime is not available on this page.",
      },
    ],
    ...overrides,
  };
}

describe("runtime diagnostics summary", () => {
  it("exposes structured provider readiness and route diagnostics for the dashboard", () => {
    const diagnostics = buildDiagnosticsSummary({
      recentErrors: [],
      providers: [createProviderSummary()],
      latestRoute: createRouteSummary(),
      runtimeMode: "enhanced",
      startupMode: "auto",
      browserFamily: "chromium",
      currentPageUrl: "https://example.com/article",
      permissionStatus: "Ready",
      cacheStats: {
        capabilityEntries: 2,
        recipeEntries: 1,
        translationEntries: 4,
      },
    } satisfies DashboardDiagnosticsInput);

    expect(diagnostics.providerSummary).toEqual([
      expect.objectContaining({
        readinessSentence: "AI Gateway is setup required before it can join fallback routing.",
        nextAction: "Add a gateway/base URL and model, then enable the provider.",
        providerClass: "Gateway",
        supportingDetail: "Transport http-api. Base URL missing. Model missing.",
      }),
    ]);
    expect(diagnostics.runtimeSummary.latestRoute).toContain("AI Gateway");
    expect(diagnostics.runtimeSummary.selectedProvider).toBe("AI Gateway");
    expect(diagnostics.runtimeSummary.primaryFailureReason).toBe("WebLLM was unsupported here.");
    expect(diagnostics.runtimeSummary.failureReason).toBe("WebLLM was unsupported here.");
  });
});

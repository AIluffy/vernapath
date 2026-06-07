import { describe, expect, it } from "vite-plus/test";
import { buildDiagnosticsSummary, type DashboardDiagnosticsInput } from "../diagnostics-contract";
import type { ProviderSummary } from "~/lib/support/observability/provider-summary";
import type { RouteTraceSummary } from "~/lib/domains/translation/route-trace";

function createProviderSummary(overrides: Partial<ProviderSummary> = {}): ProviderSummary {
  return {
    id: "gateway",
    kind: "provider",
    role: "Hosted LLM fallback",
    name: "Hosted LLM routing",
    state: "unavailable",
    description: "Hosted LLM fallback.",
    detail:
      "Remote fallback. Page text may leave your device. Add a hosted model endpoint and model before enabling this provider.",
    supportingDetail: "Transport http-api. Base URL missing. Model missing.",
    readinessSentence: "Hosted LLM routing is setup required before it can join fallback routing.",
    actionLabel: "Configure provider",
    nextAction: "Add a hosted model endpoint and model, then enable the provider.",
    providerClass: "Gateway",
    supported: true,
    pairSupported: true,
    pairSupportReason: "Current pair is supported.",
    level: 2,
    isEnabled: true,
    isRemote: true,
    fallbackEligible: true,
    isActiveProvider: false,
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
    latestRoute: "Hosted LLM routing won the latest route because it was the only ready provider.",
    mainExplanation:
      "Hosted LLM routing won the latest route because it was the only ready provider.",
    selectedProvider: "Hosted LLM routing",
    selectionReason: "Hosted LLM routing stayed eligible after local providers were skipped.",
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
        readinessSentence:
          "Hosted LLM routing is setup required before it can join fallback routing.",
        nextAction: "Add a hosted model endpoint and model, then enable the provider.",
        providerClass: "Gateway",
        supportingDetail: "Transport http-api. Base URL missing. Model missing.",
      }),
    ]);
    expect(diagnostics.runtimeSummary.latestRoute).toContain("Hosted LLM routing");
    expect(diagnostics.runtimeSummary.selectedProvider).toBe("Hosted LLM routing");
    expect(diagnostics.runtimeSummary.primaryFailureReason).toBe("WebLLM was unsupported here.");
    expect(diagnostics.runtimeSummary.failureReason).toBe("WebLLM was unsupported here.");
  });
});

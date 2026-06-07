import { describe, expect, it } from "vite-plus/test";
import { buildReleaseChecklist, buildVerificationHighlights } from "../release-checklist";
import type { ProviderSummary } from "~/lib/support/observability/provider-summary";
import type { LatestRouteTrace } from "~/lib/domains/translation/types";

function createProviderSummary(overrides: Partial<ProviderSummary> = {}): ProviderSummary {
  return {
    id: "gateway",
    kind: "provider",
    role: "fallback",
    name: "Hosted LLM routing",
    state: "error",
    providerClass: "Remote Service",
    readinessSentence: "Hosted LLM routing is setup required before it can join fallback routing.",
    description: "Gateway-backed remote provider.",
    detail: "A configured hosted model endpoint is required.",
    supportingDetail: "Transport http-api. Model gpt-4.1-mini.",
    nextAction: "Add a hosted model endpoint and model, then enable the provider.",
    actionLabel: "Configure",
    supported: true,
    pairSupported: true,
    pairSupportReason: "Current pair is supported.",
    canInitialize: false,
    canWarmup: false,
    canRetry: false,
    level: 2,
    isEnabled: true,
    isRemote: true,
    fallbackEligible: true,
    isActiveProvider: false,
    transport: "http-api",
    supportedTransports: ["http-api"],
    recommendedTransport: "http-api",
    setupRequirements: [],
    badges: ["Remote", "Gateway Recommended"],
    safetyNotes: ["Page text may leave your device."],
    configuration: {
      enabled: true,
      transport: "http-api",
      baseUrl: "",
      model: "gpt-4.1-mini",
      canConfigureTransport: true,
      canConfigureBaseUrl: true,
      canConfigureModel: true,
    },
    ...overrides,
  };
}

function createTrace(overrides: Partial<LatestRouteTrace> = {}): LatestRouteTrace {
  return {
    requestedTargetLanguage: "zh-CN",
    selectedProvider: "libretranslate",
    selectedTransport: "browser-direct",
    selectionReason: "Selected LibreTranslate because the curated adapter is ready.",
    attempts: [
      {
        providerId: "gateway",
        transport: "http-api",
        state: "setup-required",
        available: false,
        pairSupported: true,
        reasonCode: "setup-required",
        stage: "route",
        reason: "Hosted LLM routing is blocked until a hosted model endpoint is configured.",
      },
    ],
    fallbackTriggered: false,
    outcome: "translation-success",
    domTranslationState: "translated",
    updatedAt: new Date().toISOString(),
    ...overrides,
  };
}

describe("release checklist builders", () => {
  it("marks enabled remote setup gaps as needs-review when diagnostics explain the block", () => {
    const checklist = buildReleaseChecklist({
      nativeSupported: true,
      providers: [createProviderSummary()],
      latestRouteTrace: createTrace(),
      fallbackTranslationState: "idle",
    });

    const gatewayItem = checklist.find((item) => item.id === "remote-gateway-setup");
    expect(gatewayItem?.severity).toBe("warning");
    expect(gatewayItem?.status).toBe("needs-review");
  });

  it("marks restore-in-progress as blocking", () => {
    const checklist = buildReleaseChecklist({
      nativeSupported: false,
      providers: [createProviderSummary({ state: "disabled", isEnabled: false })],
      latestRouteTrace: createTrace(),
      fallbackTranslationState: "restoring",
    });

    const restoreItem = checklist.find((item) => item.id === "restore-original-safety");
    expect(restoreItem?.status).toBe("blocked");
  });

  it("highlights blocked transport/setup attempts and remote setup gaps", () => {
    const highlights = buildVerificationHighlights({
      latestRouteTrace: createTrace(),
      providers: [createProviderSummary()],
      fallbackTranslationState: "idle",
      webllmRuntimeState: null,
    });

    expect(highlights.some((line) => line.includes("Blocked transport/setup attempts"))).toBe(true);
    expect(
      highlights.some((line) => line.includes("Remote provider setup still needs attention")),
    ).toBe(true);
  });

  it("names Hosted LLM routing and hosted model endpoint guidance in the remote setup checklist", () => {
    const checklist = buildReleaseChecklist({
      nativeSupported: false,
      providers: [
        createProviderSummary({
          id: "gateway",
          name: "Hosted LLM routing",
          role: "Hosted LLM fallback",
          description: "Hosted model routing provider.",
          detail:
            "Remote fallback. Page text may leave your device. Add a hosted model endpoint and model before enabling this provider.",
        }),
      ],
      latestRouteTrace: createTrace({
        attempts: [
          {
            providerId: "gateway",
            transport: "http-api",
            state: "setup-required",
            available: false,
            pairSupported: true,
            reasonCode: "setup-required",
            stage: "route",
            reason:
              "Remote fallback. Page text may leave your device. Add a hosted model endpoint and model before enabling this provider.",
          },
        ],
      }),
      fallbackTranslationState: "idle",
    });

    const gatewayItem = checklist.find((item) => item.id === "remote-gateway-setup");
    expect(gatewayItem?.detail).toContain("Hosted LLM routing");
    expect(gatewayItem?.detail).toContain("hosted model endpoint");
  });

  it("does not flag ready remote providers only because their healthy detail mentions an endpoint", () => {
    const checklist = buildReleaseChecklist({
      nativeSupported: false,
      providers: [
        createProviderSummary({
          id: "google-translate-free",
          name: "Google Translate Free",
          state: "ready",
          detail:
            "Google Translate free public endpoint is ready. Requests leave the browser and may be rate-limited.",
          readinessSentence: "Google Translate Free is ready to run as the active provider.",
          nextAction: "Opt-in remote fallback",
          configuration: {
            enabled: true,
            transport: "browser-direct",
            canConfigureTransport: false,
            canConfigureBaseUrl: false,
            canConfigureModel: false,
          },
        }),
      ],
      latestRouteTrace: createTrace({ attempts: [] }),
      fallbackTranslationState: "idle",
    });
    const highlights = buildVerificationHighlights({
      latestRouteTrace: createTrace({ attempts: [] }),
      providers: [
        createProviderSummary({
          id: "google-translate-free",
          name: "Google Translate Free",
          state: "ready",
          detail:
            "Google Translate free public endpoint is ready. Requests leave the browser and may be rate-limited.",
          readinessSentence: "Google Translate Free is ready to run as the active provider.",
          nextAction: "Opt-in remote fallback",
          configuration: {
            enabled: true,
            transport: "browser-direct",
            canConfigureTransport: false,
            canConfigureBaseUrl: false,
            canConfigureModel: false,
          },
        }),
      ],
      fallbackTranslationState: "idle",
      webllmRuntimeState: null,
    });

    const gatewayItem = checklist.find((item) => item.id === "remote-gateway-setup");
    expect(gatewayItem?.status).toBe("ready");
    expect(
      highlights.some((line) => line.includes("Remote provider setup still needs attention")),
    ).toBe(false);
  });

  it("tracks LM Studio setup or readiness as a review item in the release checklist", () => {
    const checklist = buildReleaseChecklist({
      nativeSupported: false,
      providers: [
        createProviderSummary({
          id: "lmstudio",
          name: "LM Studio",
          role: "Local OpenAI-compatible fallback",
          isRemote: false,
          description: "Local OpenAI-compatible provider.",
          detail:
            "Local OpenAI-compatible fallback. Confirm the local LM Studio endpoint and model before enabling this provider.",
        }),
      ],
      latestRouteTrace: createTrace({
        attempts: [
          {
            providerId: "lmstudio",
            transport: "http-api",
            state: "setup-required",
            available: false,
            pairSupported: true,
            reasonCode: "setup-required",
            stage: "route",
            reason:
              "Local OpenAI-compatible fallback. Confirm the local LM Studio endpoint and model before enabling this provider.",
          },
        ],
      }),
      fallbackTranslationState: "idle",
    });

    const localItem = checklist.find((item) => item.id === "local-server-readiness");
    expect(localItem?.status).toBe("needs-review");
    expect(localItem?.detail).toContain("LM Studio");
  });

  it("treats setup-required and blocked-by-policy remote posture as expected review states", () => {
    const checklist = buildReleaseChecklist({
      nativeSupported: false,
      providers: [
        createProviderSummary({
          id: "gateway",
          name: "Hosted LLM routing",
          state: "unavailable",
          detail:
            "Remote fallback is blocked by policy until remote routing is enabled and a hosted model endpoint is configured.",
          readinessSentence:
            "Hosted LLM routing is blocked by policy or setup until its requirements are satisfied.",
          nextAction: "Enable remote routing and add a hosted model endpoint and model.",
        }),
      ],
      latestRouteTrace: createTrace({
        attempts: [
          {
            providerId: "gateway",
            transport: "http-api",
            state: "blocked",
            available: false,
            pairSupported: true,
            reasonCode: "blocked-by-policy",
            stage: "route",
            reason:
              "Hosted LLM routing is blocked by policy until remote routing is enabled for this page.",
          },
        ],
      }),
      fallbackTranslationState: "idle",
    });

    const remoteItem = checklist.find((item) => item.id === "remote-gateway-setup");
    const transportItem = checklist.find((item) => item.id === "transport-downgrade-visible");
    expect(remoteItem).toEqual(
      expect.objectContaining({
        severity: "warning",
        status: "needs-review",
      }),
    );
    expect(transportItem).toEqual(
      expect.objectContaining({
        severity: "warning",
        status: "needs-review",
      }),
    );
  });

  it("keeps unsupported browser-runtime posture as a review item when fallback truth stays clear", () => {
    const checklist = buildReleaseChecklist({
      nativeSupported: false,
      providers: [
        createProviderSummary({
          id: "webllm",
          name: "WebLLM",
          isRemote: false,
          state: "unsupported",
          providerClass: "Browser Runtime",
          detail: "WebLLM is unsupported in this browser runtime.",
          readinessSentence: "WebLLM is unsupported here for the current browser or page context.",
          nextAction: "Use a supported provider for this page.",
        }),
      ],
      latestRouteTrace: createTrace({
        selectedProvider: "wasm-nmt",
        selectedTransport: "local-runtime",
        attempts: [
          {
            providerId: "webllm",
            transport: "browser-direct",
            state: "unsupported",
            available: false,
            pairSupported: true,
            reasonCode: "not-ready",
            stage: "route",
            reason: "WebLLM is unsupported in this browser runtime.",
          },
        ],
      }),
      fallbackTranslationState: "idle",
    });

    const localItem = checklist.find((item) => item.id === "local-server-readiness");
    const transportItem = checklist.find((item) => item.id === "transport-downgrade-visible");
    expect(localItem?.status).toBe("ready");
    expect(transportItem).toEqual(
      expect.objectContaining({
        severity: "warning",
        status: "needs-review",
      }),
    );
  });

  it("downgrades degraded fallback to warning when another provider succeeds cleanly", () => {
    const checklist = buildReleaseChecklist({
      nativeSupported: false,
      providers: [
        createProviderSummary({
          id: "ollama",
          name: "Ollama",
          isRemote: false,
          state: "error",
          role: "Local Server",
          detail: "Ollama is degraded right now, so fallback may move to another provider.",
          readinessSentence:
            "Ollama is degraded right now, so fallback may move to another provider.",
          nextAction: "Review the provider error and retry.",
        }),
        createProviderSummary({
          id: "wasm-nmt",
          name: "WASM NMT",
          isRemote: false,
          state: "ready",
          role: "Offline Engine",
          detail: "Offline fallback is ready.",
          readinessSentence: "WASM NMT is ready for fallback routing.",
        }),
      ],
      latestRouteTrace: createTrace({
        selectedProvider: "wasm-nmt",
        selectedTransport: "local-runtime",
        fallbackTriggered: true,
        attempts: [
          {
            providerId: "ollama",
            transport: "http-api",
            state: "error",
            available: false,
            pairSupported: true,
            reasonCode: "failed",
            stage: "fallback",
            reason: "Ollama failed, so routing fell back to WASM NMT.",
          },
        ],
      }),
      fallbackTranslationState: "translated",
    });

    const localItem = checklist.find((item) => item.id === "local-server-readiness");
    const transportItem = checklist.find((item) => item.id === "transport-downgrade-visible");
    expect(localItem).toEqual(
      expect.objectContaining({
        severity: "warning",
        status: "needs-review",
      }),
    );
    expect(transportItem).toEqual(
      expect.objectContaining({
        severity: "warning",
        status: "needs-review",
      }),
    );
  });
});

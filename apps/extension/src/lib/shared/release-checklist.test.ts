import { describe, expect, it } from "vite-plus/test";
import { buildReleaseChecklist, buildVerificationHighlights } from "./release-checklist";
import type { ProviderSummary } from "./provider-summary";
import type { LatestRouteTrace } from "../translation/types";

function createProviderSummary(overrides: Partial<ProviderSummary> = {}): ProviderSummary {
  return {
    id: "chatgpt",
    kind: "provider",
    role: "fallback",
    name: "ChatGPT",
    state: "error",
    providerClass: "Remote Service",
    readinessSentence: "ChatGPT is setup required before it can join fallback routing.",
    description: "Gateway-backed remote provider.",
    detail: "A configured gateway/base URL is required.",
    supportingDetail: "Transport http-api. Model gpt-4.1-mini.",
    nextAction: "Add a gateway/base URL and model, then enable the provider.",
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
    selectedAsPreferred: false,
    priorityIndex: 3,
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
        providerId: "chatgpt",
        transport: "http-api",
        state: "setup-required",
        available: false,
        pairSupported: true,
        reasonCode: "setup-required",
        stage: "route",
        reason: "ChatGPT is blocked until a gateway/base URL is configured.",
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
  it("marks enabled remote setup gaps as blocking", () => {
    const checklist = buildReleaseChecklist({
      nativeSupported: true,
      providers: [createProviderSummary()],
      latestRouteTrace: createTrace(),
      fallbackTranslationState: "idle",
    });

    const gatewayItem = checklist.find((item) => item.id === "remote-gateway-setup");
    expect(gatewayItem?.severity).toBe("blocking");
    expect(gatewayItem?.status).toBe("blocked");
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

  it("names AI Gateway and gateway/base URL guidance in the remote setup checklist", () => {
    const checklist = buildReleaseChecklist({
      nativeSupported: false,
      providers: [
        createProviderSummary({
          id: "gateway",
          name: "AI Gateway",
          role: "Remote gateway fallback",
          description: "Remote gateway provider.",
          detail:
            "Remote fallback. Page text may leave your device. Add a gateway/base URL and model before enabling this provider.",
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
              "Remote fallback. Page text may leave your device. Add a gateway/base URL and model before enabling this provider.",
          },
        ],
      }),
      fallbackTranslationState: "idle",
    });

    const gatewayItem = checklist.find((item) => item.id === "remote-gateway-setup");
    expect(gatewayItem?.detail).toContain("AI Gateway");
    expect(gatewayItem?.detail).toContain("gateway/base URL");
  });

  it("tracks LM Studio setup or readiness in the release checklist", () => {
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
    expect(localItem?.status).toBe("blocked");
    expect(localItem?.detail).toContain("LM Studio");
  });
});

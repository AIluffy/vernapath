import { describe, expect, it } from "vite-plus/test";
import type { ProviderSummary } from "~/lib/support/observability/provider-summary";
import { buildNotices, buildQuickActions } from "../dashboard-summary-presenters";

type NoticeArgs = Parameters<typeof buildNotices>[0];

function createProviderSummary(
  overrides: Pick<ProviderSummary, "id" | "state" | "detail"> & Partial<ProviderSummary>,
): ProviderSummary {
  const { id, state, detail, ...rest } = overrides;

  return {
    id,
    kind: "provider",
    role: "Fallback provider",
    name: "Provider",
    state,
    providerClass: "Provider",
    readinessSentence: "",
    description: "",
    detail,
    supportingDetail: "",
    nextAction: "",
    actionLabel: "",
    level: 2,
    supportedTransports: [],
    setupRequirements: [],
    badges: [],
    safetyNotes: [],
    configuration: {
      canConfigureTransport: false,
      canConfigureBaseUrl: false,
      canConfigureModel: false,
    },
    ...rest,
  };
}

function createNoticeArgs(overrides: Partial<NoticeArgs> = {}): NoticeArgs {
  return {
    providers: [],
    permissionSummary: {
      hasStorage: true,
      hasActiveTab: true,
      hasTabs: true,
      hasScripting: true,
      hasHostAccess: true,
      missingPermissions: [],
      missingOrigins: [],
      injectable: true,
    },
    browserTarget: {
      family: "chromium",
      supportsOffscreen: true,
      supportsSidePanel: true,
      supportsBuiltInAi: false,
      supportsWebGpu: false,
      browserNote: "",
      webllmConstraintNote: "WebLLM is unavailable in this browser.",
    },
    session: null,
    classification: "unknown",
    targetTab: {
      tabId: 1,
      capturedAt: "2026-05-24T00:00:00.000Z",
    },
    liveUrl: "https://example.com",
    ...overrides,
  };
}

describe("dashboard summary presenters", () => {
  it("recommends the default target language before other available page actions", () => {
    const quickActions = buildQuickActions(
      [
        {
          code: "de",
          label: "Deutsch",
          mode: "native",
          active: false,
          available: true,
        },
        {
          code: "en",
          label: "English",
          mode: "native",
          active: true,
          available: true,
        },
        {
          code: "fr",
          label: "Français",
          mode: "translation",
          active: false,
          available: true,
        },
      ],
      {
        pageLang: "en",
        supportedLanguages: [],
        confidence: 0.8,
        switchMode: "unknown",
      },
      "fr",
    );

    expect(quickActions.recommended.map((action) => action.code)).toEqual(["fr", "de"]);
  });

  it("does not offer lite-mode notice actions", () => {
    const notices = buildNotices(
      createNoticeArgs({
        providers: [
          createProviderSummary({
            id: "ollama",
            state: "offline",
            detail: "Ollama is offline.",
          }),
          createProviderSummary({
            id: "webllm",
            state: "unsupported",
            detail: "WebLLM is unsupported.",
          }),
        ],
        session: {
          tabId: 1,
          lastSwitchStatus: "failed",
          lastUpdatedAt: "2026-05-24T00:00:00.000Z",
          lastError: {
            code: "translation-failed",
            message: "Translation failed.",
            sourceModule: "dashboard",
          },
        },
      }),
    );

    expect(notices).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: "provider-offline",
          actions: ["retry-switch", "open-settings", "dismiss"],
        }),
        expect.objectContaining({
          id: "webllm-unsupported",
          actions: ["open-settings", "dismiss"],
        }),
        expect.objectContaining({
          id: "native-verify-failed",
          actions: ["retry-switch", "dismiss"],
        }),
      ]),
    );
    expect(notices.flatMap((notice) => notice.actions)).not.toContain("switch-lite");
  });
});

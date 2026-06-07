import { getAppSettingsSummary, type AppSettingsSummary } from "./app-settings-summary";
import { registerDashboardTabSync } from "./dashboard-tab-sync";
import { DEFAULT_DASHBOARD_TRANSLATOR, type DashboardTranslator } from "./dashboard-i18n";
import {
  formatProviderError,
  formatRuntimeError,
  type AlertAction,
  type AlertMessage,
  type ErrorDisplaySource,
} from "./error-display";
import { buildSettingsPageModel, type SettingsPageModel } from "./settings-page-model";
import { createSettingsActionHandlers } from "./settings-action-handlers";
import { subscribeSettingsSummaryInvalidations } from "./dashboard-storage-subscriptions";
import type { ToastMessageInput } from "./toast";
import type { WebLlmModelOption } from "~/lib/domains/ai/webllm-catalog";
import { DEFAULT_SETTINGS_SECTION_ID, type SettingsSectionId } from "../settings-sections";

interface SettingsPageControllerInput {
  i18n?: DashboardTranslator;
  onToast?: (message: ToastMessageInput) => void;
}

type WebLlmModelCatalogStatus = "idle" | "loading" | "loaded";

const WEBLLM_CONNECT_ACTION_LABEL = "WebLLM connect";

function getI18n(input: SettingsPageControllerInput): DashboardTranslator {
  return input.i18n ?? DEFAULT_DASHBOARD_TRANSLATOR;
}

function shouldUseRuntimeError(label: string): boolean {
  return (
    label.endsWith(" local server") || label.startsWith("WASM ") || label.startsWith("WebLLM ")
  );
}

function getActionErrorSource(label: string, activeSection: SettingsSectionId): ErrorDisplaySource {
  if (label.startsWith("WASM ")) {
    return "wasm-nmt-registry";
  }

  if (label.endsWith(" local server") || label.startsWith("WebLLM ")) {
    return "runtime";
  }

  return activeSection === "engines" ? "provider-save" : "provider";
}

export function createSettingsPageController(getInput: () => SettingsPageControllerInput) {
  let summary = $state<AppSettingsSummary | null>(null);
  let busyAction = $state("");
  let errorNotice = $state<AlertMessage | null>(null);
  let activeSection = $state<SettingsSectionId>(DEFAULT_SETTINGS_SECTION_ID);
  let summaryRefreshTimer: number | undefined;
  let webllmModelOptions = $state<WebLlmModelOption[]>([]);
  let webllmModelCatalogStatus = $state<WebLlmModelCatalogStatus>("idle");

  const pageModel = $derived.by<SettingsPageModel | null>(() => {
    const i18n = getI18n(getInput());
    return summary ? buildSettingsPageModel(summary, { i18n, webllmModelOptions }) : null;
  });
  const settingsIssueCount = $derived(
    summary
      ? summary.runtime.releaseChecklist.filter(
          (item) => item.status === "blocked" || item.status === "needs-review",
        ).length
      : 0,
  );
  const settingsIssueLabel = $derived(
    settingsIssueCount > 0 ? pageModel?.readinessLabel : undefined,
  );

  async function loadSummary() {
    summary = await getAppSettingsSummary();
  }

  function createRetryAction(retry: () => void | Promise<void>): AlertAction {
    return {
      label: getI18n(getInput()).t("alert.action.retry"),
      onClick: retry,
      disabled: Boolean(busyAction),
    };
  }

  function createDiagnosticsAction(): AlertAction {
    return {
      label: getI18n(getInput()).t("alert.action.viewDiagnostics"),
      onClick: () => setActiveSection("diagnostics"),
    };
  }

  function withErrorActions(
    message: AlertMessage,
    retry?: () => void | Promise<void>,
  ): AlertMessage {
    return {
      ...message,
      actions: [...(retry ? [createRetryAction(retry)] : []), createDiagnosticsAction()],
    };
  }

  async function loadWebLlmModelOptions() {
    if (webllmModelCatalogStatus !== "idle") {
      return;
    }

    webllmModelCatalogStatus = "loading";
    try {
      const { getWebLlmModelOptions } = await import("~/lib/domains/ai/webllm-catalog");
      webllmModelOptions = await getWebLlmModelOptions();
      webllmModelCatalogStatus = "loaded";
    } catch (error) {
      webllmModelCatalogStatus = "idle";
      errorNotice = withErrorActions(formatRuntimeError(error, getI18n(getInput())), () =>
        loadWebLlmModelOptions(),
      );
    }
  }

  function setActiveSection(sectionId: SettingsSectionId) {
    activeSection = sectionId;
    if (sectionId === "engines") {
      void loadWebLlmModelOptions();
    }
  }

  function scheduleSummaryLoad() {
    if (summaryRefreshTimer) {
      window.clearTimeout(summaryRefreshTimer);
    }

    summaryRefreshTimer = window.setTimeout(() => {
      summaryRefreshTimer = undefined;
      void loadSummary();
    }, 100);
  }

  async function runAction(
    label: string,
    action: () => Promise<AppSettingsSummary>,
    successMessage?: string,
  ) {
    busyAction = label;
    errorNotice = null;

    try {
      summary = await action();
      if (label === WEBLLM_CONNECT_ACTION_LABEL) {
        void loadWebLlmModelOptions();
      }
      if (successMessage) {
        getInput().onToast?.({
          variant: "success",
          title: getI18n(getInput()).t("alert.success.title"),
          description: successMessage,
        });
      }
      return true;
    } catch (error) {
      const i18n = getI18n(getInput());
      const source = getActionErrorSource(label, activeSection);
      const formattedError = shouldUseRuntimeError(label)
        ? formatRuntimeError(error, i18n, source)
        : formatProviderError(error, i18n, source);
      errorNotice = withErrorActions(formattedError, async () => {
        await runAction(label, action, successMessage);
      });
      return false;
    } finally {
      busyAction = "";
    }
  }

  const settingsActions = createSettingsActionHandlers(runAction);

  function dismissErrorNotice() {
    errorNotice = null;
  }

  function mount() {
    void loadSummary();

    const unsubscribeStorage = subscribeSettingsSummaryInvalidations(scheduleSummaryLoad);
    const stopTabSync = registerDashboardTabSync(() => loadSummary());

    return () => {
      if (summaryRefreshTimer) {
        window.clearTimeout(summaryRefreshTimer);
      }

      unsubscribeStorage();
      stopTabSync();
    };
  }

  return {
    get summary() {
      return summary;
    },
    get pageModel() {
      return pageModel;
    },
    get activeSection() {
      return activeSection;
    },
    get errorNotice() {
      return errorNotice;
    },
    get busyAction() {
      return busyAction;
    },
    get settingsActions() {
      return settingsActions;
    },
    get settingsIssueCount() {
      return settingsIssueCount;
    },
    get settingsIssueLabel() {
      return settingsIssueLabel;
    },
    dismissErrorNotice,
    loadSummary,
    mount,
    setActiveSection,
  };
}

export type SettingsPageController = ReturnType<typeof createSettingsPageController>;

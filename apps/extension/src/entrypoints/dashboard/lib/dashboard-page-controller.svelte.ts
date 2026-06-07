import { untrack } from "svelte";
import type { DashboardPageRoute } from "~/lib/platform/browser/dashboard-page";
import { formatRuntimeError, type AlertAction, type AlertMessage } from "./error-display";
import { registerDashboardTabSync } from "./dashboard-tab-sync";
import {
  dismissDashboardNotice,
  getDashboardSummary,
  refreshCurrentPageAnalysis,
  rerunNativeSwitchTest,
  runQuickLanguageAction,
  type DashboardNotice,
  type DashboardSummary,
} from "./dashboard-summary";
import {
  buildDashboardPageViewModel,
  getRecommendedDashboardAction,
  type DashboardPageViewModel,
} from "./dashboard-page-presenter";
import { DEFAULT_DASHBOARD_TRANSLATOR, type DashboardTranslator } from "./dashboard-i18n";
import { subscribeDashboardSummaryInvalidations } from "./dashboard-storage-subscriptions";
import type { ToastMessageInput } from "./toast";

interface DashboardPageControllerInput {
  navigate: (route: DashboardPageRoute) => void;
  i18n?: DashboardTranslator;
  onToast?: (message: ToastMessageInput) => void;
}

const REFRESH_INTERVAL_MS = 8_000;

function getI18n(input: DashboardPageControllerInput): DashboardTranslator {
  return input.i18n ?? DEFAULT_DASHBOARD_TRANSLATOR;
}

export function createDashboardPageController(getInput: () => DashboardPageControllerInput) {
  let summary = $state<DashboardSummary | null>(null);
  let pendingAction = $state("");
  let updateNotice = $state<AlertMessage | null>(null);

  const viewModel = $derived.by<DashboardPageViewModel>(() =>
    buildDashboardPageViewModel(summary, getI18n(getInput())),
  );

  function createRetryAction(retry: () => void | Promise<void>): AlertAction {
    return {
      label: getI18n(getInput()).t("alert.action.retry"),
      onClick: retry,
      disabled: Boolean(pendingAction),
    };
  }

  function createDiagnosticsAction(): AlertAction {
    return {
      label: getI18n(getInput()).t("alert.action.viewDiagnostics"),
      onClick: () =>
        document.getElementById("dashboard-diagnostics")?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        }),
    };
  }

  function createSuccessToast(description: string): ToastMessageInput {
    return {
      variant: "success",
      title: getI18n(getInput()).t("alert.success.title"),
      description,
    };
  }

  function createErrorNotice(error: unknown, retry: () => void | Promise<void>): AlertMessage {
    return {
      ...formatRuntimeError(error, getI18n(getInput())),
      actions: [createRetryAction(retry), createDiagnosticsAction()],
    };
  }

  async function loadSummary(forceFresh = false) {
    summary = await getDashboardSummary({ forceFresh });
  }

  function refreshSummary(forceFresh = false): Promise<void> {
    return untrack(() => loadSummary(forceFresh));
  }

  async function runAction(
    label: string,
    action: () => Promise<DashboardSummary>,
    successMessage?: string,
  ) {
    pendingAction = label;
    updateNotice = null;

    try {
      summary = await action();
      getInput().onToast?.(
        createSuccessToast(
          successMessage ?? getI18n(getInput()).t("dashboard.update.generic", { label }),
        ),
      );
    } catch (error) {
      updateNotice = createErrorNotice(error, () => runAction(label, action, successMessage));
      summary = await getDashboardSummary();
    } finally {
      pendingAction = "";
    }
  }

  async function handleNoticeAction(
    notice: DashboardNotice,
    action: DashboardNotice["actions"][number],
  ) {
    if (action === "retry-switch") {
      await runAction(
        viewModel.actionText.retry,
        () => rerunNativeSwitchTest(),
        viewModel.updateText.latestSwitchRetried,
      );
      return;
    }

    if (action === "open-settings") {
      getInput().navigate("settings");
      return;
    }

    await runAction(
      viewModel.actionText.dismiss,
      () => dismissDashboardNotice(notice.id),
      viewModel.updateText.noticeDismissed,
    );
  }

  async function runPrimaryAction() {
    const nextSummary = summary;
    if (!nextSummary) {
      return;
    }

    if (nextSummary.emptyState) {
      getInput().navigate("settings");
      return;
    }

    const notice = nextSummary.notices[0];
    if (notice) {
      const action = notice.actions.includes("open-settings") ? "open-settings" : notice.actions[0];
      if (action) {
        await handleNoticeAction(notice, action);
      }
      return;
    }

    const action = getRecommendedDashboardAction(nextSummary);
    if (action?.code) {
      const label =
        action.mode === "translation"
          ? viewModel.actionText.translateLocally
          : getI18n(getInput()).t("dashboard.action.switchTo", {
              language: action.label,
            });
      await runAction(
        label,
        () => runQuickLanguageAction(action.code),
        action.mode === "translation"
          ? viewModel.updateText.translationRouteRequested
          : viewModel.updateText.siteSwitchRequested,
      );
      return;
    }

    await runAction(
      viewModel.actionText.refresh,
      () => refreshCurrentPageAnalysis(),
      viewModel.updateText.analysisRefreshed,
    );
  }

  async function retryLatestSwitch() {
    await runAction(
      viewModel.actionText.retry,
      () => rerunNativeSwitchTest(),
      viewModel.updateText.sitePathRetried,
    );
  }

  async function refreshCurrentPage() {
    await runAction(
      viewModel.actionText.refresh,
      () => refreshCurrentPageAnalysis(),
      viewModel.updateText.analysisRefreshed,
    );
  }

  function dismissUpdateNotice() {
    updateNotice = null;
  }

  function mount() {
    void refreshSummary(true);

    let interval: number | null = null;

    const shouldPoll = () => document.visibilityState === "visible" && document.hasFocus();

    const startPolling = () => {
      if (interval !== null || !shouldPoll()) {
        return;
      }

      interval = window.setInterval(() => {
        void refreshSummary();
      }, REFRESH_INTERVAL_MS);
    };

    const stopPolling = () => {
      if (interval === null) {
        return;
      }

      window.clearInterval(interval);
      interval = null;
    };

    const refreshAndStartPolling = () => {
      void refreshSummary();
      startPolling();
    };

    const handleFocus = () => {
      refreshAndStartPolling();
    };

    const handleVisibilityChange = () => {
      if (shouldPoll()) {
        refreshAndStartPolling();
        return;
      }

      stopPolling();
    };

    startPolling();
    window.addEventListener("focus", handleFocus);
    window.addEventListener("blur", stopPolling);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    const unsubscribeStorage = subscribeDashboardSummaryInvalidations(() => {
      void refreshSummary(true);
    });

    const stopTabSync = registerDashboardTabSync(refreshSummary);

    return () => {
      stopPolling();
      window.removeEventListener("focus", handleFocus);
      window.removeEventListener("blur", stopPolling);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      unsubscribeStorage();
      stopTabSync();
    };
  }

  return {
    get summary() {
      return summary;
    },
    get viewModel() {
      return viewModel;
    },
    get pendingAction() {
      return pendingAction;
    },
    get updateNotice() {
      return updateNotice;
    },
    dismissUpdateNotice,
    handleNoticeAction,
    mount,
    refreshCurrentPage,
    refreshSummary,
    retryLatestSwitch,
    runPrimaryAction,
  };
}

export type DashboardPageController = ReturnType<typeof createDashboardPageController>;

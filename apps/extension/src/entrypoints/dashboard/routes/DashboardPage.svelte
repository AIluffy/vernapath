<script lang="ts">
  import { onMount } from "svelte";
  import type { DashboardPageRoute } from "~/lib/platform/browser/dashboard-page";
  import {
    DEFAULT_DASHBOARD_TRANSLATOR,
    type DashboardTranslator,
  } from "../lib/dashboard-i18n";
  import type { ToastMessageInput } from "../lib/toast";
  import { createDashboardPageController } from "../lib/dashboard-page-controller.svelte";
  import DashboardDiagnosticsCard from "../components/DashboardDiagnosticsCard.svelte";
  import DashboardHero from "../components/DashboardHero.svelte";
  import DashboardStatusDetails from "../components/DashboardStatusDetails.svelte";
  import ErrorBanner from "../components/ErrorBanner.svelte";
  import PageHeader from "../components/PageHeader.svelte";
  import TranslationPerformancePanel from "../components/TranslationPerformancePanel.svelte";

  interface Props {
    navigate: (route: DashboardPageRoute) => void;
    i18n?: DashboardTranslator;
    onToast?: (message: ToastMessageInput) => void;
  }

  let { navigate, i18n = DEFAULT_DASHBOARD_TRANSLATOR, onToast }: Props = $props();
  const controller = createDashboardPageController(() => ({ navigate, i18n, onToast }));

  onMount(() => {
    return controller.mount();
  });
</script>

<PageHeader
  title={controller.viewModel.text.pageTitle}
  description={controller.viewModel.text.pageDescription}
/>

<DashboardHero
  summary={controller.summary}
  viewModel={controller.viewModel}
  pendingAction={controller.pendingAction}
  onPrimaryAction={controller.runPrimaryAction}
  onRetrySitePath={controller.retryLatestSwitch}
  onRefresh={controller.refreshCurrentPage}
/>

{#if controller.summary}
  {#if controller.updateNotice}
    <ErrorBanner
      variant={controller.updateNotice.variant}
      title={controller.updateNotice.title}
      description={controller.updateNotice.description}
      actions={controller.updateNotice.actions}
      dismissible={controller.updateNotice.dismissible}
      dismissLabel={i18n.t("alert.dismiss")}
      onDismiss={controller.dismissUpdateNotice}
    />
  {/if}

  <DashboardStatusDetails
    details={controller.viewModel.statusDetails}
    label={controller.viewModel.text.summaryAria}
  />

  {#if controller.summary.notices.length > 0}
    <DashboardDiagnosticsCard
      summary={controller.summary}
      viewModel={controller.viewModel}
      pendingAction={controller.pendingAction}
      onNoticeAction={controller.handleNoticeAction}
    />
    <TranslationPerformancePanel value={controller.summary.translationPerformance} {i18n} />
  {:else}
    <TranslationPerformancePanel value={controller.summary.translationPerformance} {i18n} />
    <DashboardDiagnosticsCard
      summary={controller.summary}
      viewModel={controller.viewModel}
      pendingAction={controller.pendingAction}
      onNoticeAction={controller.handleNoticeAction}
    />
  {/if}
{/if}

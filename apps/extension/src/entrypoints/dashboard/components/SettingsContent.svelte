<script lang="ts">
  import type { Snippet } from "svelte";
  import type { AlertMessage } from "../lib/error-display";
  import {
    DEFAULT_DASHBOARD_TRANSLATOR,
    type DashboardTranslator,
  } from "../lib/dashboard-i18n";
  import ErrorBanner from "./ErrorBanner.svelte";
  import PageHeader from "./PageHeader.svelte";

  interface Props {
    eyebrow: string;
    title: string;
    description: string;
    issueCount?: number;
    issueLabel?: string;
    onIssueClick?: () => void;
    notice?: AlertMessage | null;
    onNoticeDismiss?: () => void;
    wide?: boolean;
    i18n?: DashboardTranslator;
    children?: Snippet;
  }

  let {
    eyebrow,
    title,
    description,
    issueCount,
    issueLabel,
    onIssueClick,
    notice = null,
    onNoticeDismiss,
    wide = false,
    i18n = DEFAULT_DASHBOARD_TRANSLATOR,
    children,
  }: Props = $props();
</script>

<section class="settings-editor" data-wide={wide}>
  <header class="settings-editor-header">
    <PageHeader
      {eyebrow}
      {title}
      {description}
      {issueCount}
      {issueLabel}
      {onIssueClick}
    />
  </header>

  {#if notice}
    <div class="settings-editor-notice">
      <ErrorBanner
        variant={notice.variant}
        title={notice.title}
        description={notice.description}
        actions={notice.actions}
        dismissible={notice.dismissible}
        dismissLabel={i18n.t("alert.dismiss")}
        onDismiss={onNoticeDismiss}
      />
    </div>
  {/if}

  <div class="settings-editor-body">
    {@render children?.()}
  </div>
</section>

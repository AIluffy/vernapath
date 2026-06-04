<script lang="ts">
  interface Props {
    eyebrow?: string;
    title: string;
    description: string;
    issueCount?: number;
    issueLabel?: string;
    onIssueClick?: () => void;
  }

  let {
    eyebrow,
    title,
    description,
    issueCount,
    issueLabel,
    onIssueClick,
  }: Props = $props();

  const shouldShowIssueCount = $derived(
    issueCount !== undefined && !issueLabel?.trim().startsWith(String(issueCount)),
  );
</script>

<header class="page-header">
  <div class="page-header-copy">
    {#if eyebrow}
      <p class="page-header-eyebrow">{eyebrow}</p>
    {/if}

    <div class="page-header-title-group">
      <h1>{title}</h1>
      <p>{description}</p>
    </div>
  </div>

  {#if issueLabel}
    {#if onIssueClick}
      <button class="page-header-issue" type="button" onclick={onIssueClick}>
        {#if shouldShowIssueCount}
          <span class="page-header-issue-count">{issueCount}</span>
        {/if}
        <span>{issueLabel}</span>
      </button>
    {:else}
      <div class="page-header-issue" role="status">
        {#if shouldShowIssueCount}
          <span class="page-header-issue-count">{issueCount}</span>
        {/if}
        <span>{issueLabel}</span>
      </div>
    {/if}
  {/if}
</header>

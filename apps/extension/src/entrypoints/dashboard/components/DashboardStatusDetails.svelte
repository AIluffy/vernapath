<script lang="ts">
  import type { DashboardStatusDetail } from "../lib/dashboard-page-presenter";

  interface Props {
    details: DashboardStatusDetail[];
    label: string;
  }

  let { details, label }: Props = $props();
</script>

<section class="current-page-details" aria-label={label}>
  {#each details as item (item.label)}
    <div>
      <span>{item.label}</span>
      <strong>{item.value}</strong>
    </div>
  {/each}
</section>

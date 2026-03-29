<script lang="ts">
  import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
  } from "~/components/ui/card/index.js";

  interface SummaryItem {
    label: string;
    value: string;
  }

  interface Props {
    title: string;
    copy: string;
    items: SummaryItem[];
  }

  let { title, copy, items }: Props = $props();
</script>

<Card class="border-border/70 shadow-sm">
  <CardHeader>
    <CardTitle class="text-lg">{title}</CardTitle>
    <CardDescription>{copy}</CardDescription>
  </CardHeader>

  <CardContent class="space-y-3">
    {#each items as item (item.label)}
      <div class="flex items-center justify-between gap-4 rounded-xl border bg-muted/20 px-4 py-3">
        <span class="text-sm text-muted-foreground">{item.label}</span>
        <strong class="text-sm font-semibold text-foreground">{item.value}</strong>
      </div>
    {/each}
  </CardContent>
</Card>

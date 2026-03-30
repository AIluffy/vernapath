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

<Card class="border-border/60 bg-card/70 shadow-sm" size="sm">
  <CardHeader class="gap-1.5">
    <CardTitle class="text-base">{title}</CardTitle>
    <CardDescription class="text-sm leading-6">{copy}</CardDescription>
  </CardHeader>

  <CardContent class="space-y-2.5 pb-1">
    {#each items as item (item.label)}
      <div class="flex items-center justify-between gap-4 rounded-xl bg-muted/35 px-3 py-2.5">
        <span class="text-sm text-muted-foreground">{item.label}</span>
        <strong class="text-sm font-semibold text-foreground">{item.value}</strong>
      </div>
    {/each}
  </CardContent>
</Card>

<script lang="ts">
  import type { Snippet } from "svelte";
  import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
  } from "~/components/ui/card/index.js";

  interface Props {
    title: string;
    description: string;
    children?: Snippet;
  }

  let { title, description, children }: Props = $props();
</script>

<Card class="border-border/60 bg-card/70 shadow-sm" size="sm">
  <CardHeader class="gap-1.5">
    <CardTitle class="text-base">{title}</CardTitle>
    <CardDescription class="max-w-2xl text-sm leading-6">{description}</CardDescription>
  </CardHeader>
  <CardContent class="pb-1">
    {@render children?.()}
  </CardContent>
</Card>

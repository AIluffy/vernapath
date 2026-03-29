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

<Card class="border-border/70 shadow-sm">
  <CardHeader>
    <CardTitle class="text-lg">{title}</CardTitle>
    <CardDescription class="max-w-2xl">{description}</CardDescription>
  </CardHeader>
  <CardContent>
    {@render children?.()}
  </CardContent>
</Card>

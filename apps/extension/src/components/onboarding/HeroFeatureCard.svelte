<script lang="ts">
  import {
    Card,
    CardContent,
    CardHeader,
    CardTitle,
  } from "~/components/ui/card/index.js";
  import IconGlyph from "./IconGlyph.svelte";

  interface Props {
    pills: string[];
    flowItems: string[];
  }

  let { pills, flowItems }: Props = $props();
</script>

<Card class="border-border/70 shadow-sm">
  <CardHeader class="gap-3">
    <div class="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
      <IconGlyph name="routing" className="h-4 w-4" />
      Product route
    </div>
    <CardTitle class="text-lg">How the extension decides what to do</CardTitle>
  </CardHeader>

  <CardContent class="space-y-4">
    <div class="grid gap-3">
      {#each flowItems as item, index (item)}
        <div class="flex items-center gap-3 rounded-xl border bg-muted/20 px-4 py-3">
          <div class="flex size-9 items-center justify-center rounded-full bg-background text-sm font-semibold text-foreground shadow-sm">
            {index + 1}
          </div>
          <div class="flex-1 text-sm font-medium text-foreground">
            {item}
          </div>
        </div>
      {/each}
    </div>

    <div class="flex flex-wrap gap-2">
      {#each pills as pill (pill)}
        <span class="inline-flex items-center rounded-full border bg-background px-3 py-1.5 text-sm text-muted-foreground">
          {pill}
        </span>
      {/each}
    </div>
  </CardContent>
</Card>

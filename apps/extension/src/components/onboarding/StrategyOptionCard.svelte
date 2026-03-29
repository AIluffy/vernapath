<script lang="ts">
  import {
    Card,
    CardContent,
    CardHeader,
    CardTitle,
  } from "~/components/ui/card/index.js";
  import { cn } from "~/lib/utils";
  import type { TranslationStrategyOption } from "~/lib/shared/onboarding";
  import Badge from "./Badge.svelte";
  import IconGlyph from "./IconGlyph.svelte";

  interface Props {
    option: TranslationStrategyOption;
    selected: boolean;
    onSelect?: () => void;
  }

  let { option, selected, onSelect }: Props = $props();
</script>

<button class="h-full text-left" type="button" onclick={onSelect}>
  <Card
    class={cn(
      "h-full border-border/70 transition-colors hover:border-primary/50 hover:bg-accent/20",
      selected && "border-primary bg-primary/5 shadow-sm"
    )}
  >
    <CardHeader class="gap-4">
      <div class="flex items-start justify-between gap-3">
        <div class={cn("flex size-11 items-center justify-center rounded-xl bg-muted text-muted-foreground", selected && "bg-background text-primary")}>
          <IconGlyph name={option.icon} className="h-5 w-5" />
        </div>
        {#if option.label}
          <Badge label={option.label} tone="accent" />
        {/if}
      </div>
      <CardTitle class="text-lg">{option.name}</CardTitle>
      <p class="text-sm leading-6 text-muted-foreground">{option.description}</p>
    </CardHeader>

    <CardContent>
      <div class="rounded-xl border bg-muted/20 p-3">
        <div class="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
          Routing chain
        </div>
        <div class="mt-2 text-sm leading-6 text-foreground">{option.chain}</div>
      </div>
    </CardContent>
  </Card>
</button>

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
    size="sm"
    class={cn(
      "h-full border-border/60 bg-card/70 transition-colors hover:border-primary/40 hover:bg-accent/10",
      selected && "border-primary bg-primary/5 shadow-sm"
    )}
  >
    <CardHeader class="gap-3">
      <div class="flex items-start justify-between gap-3">
        <div class={cn("flex size-10 items-center justify-center rounded-xl bg-muted/70 text-muted-foreground", selected && "bg-background text-primary")}>
          <IconGlyph name={option.icon} className="h-[18px] w-[18px]" />
        </div>
        {#if option.label}
          <Badge label={option.label} tone="accent" />
        {/if}
      </div>
      <CardTitle class="text-base">{option.name}</CardTitle>
      <p class="text-sm leading-5 text-muted-foreground">{option.description}</p>
    </CardHeader>

    <CardContent class="pb-1">
      <div class="rounded-xl bg-muted/35 p-3">
        <div class="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
          Routing chain
        </div>
        <div class="mt-1.5 text-sm leading-5 text-foreground">{option.chain}</div>
      </div>
    </CardContent>
  </Card>
</button>

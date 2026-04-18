<script lang="ts">
  import { Button } from "~/components/ui/button/index.js";
  import {
    Card,
    CardContent,
  } from "~/components/ui/card/index.js";
  import Badge from "./Badge.svelte";
  import IconGlyph from "./IconGlyph.svelte";

  interface Props {
    icon: "shield" | "chip" | "spark" | "server" | "cube" | "database";
    title: string;
    description: string;
    detail: string;
    status: "success" | "warning" | "error" | "optional";
    actionLabel?: string;
    onAction?: () => void;
  }

  let { icon, title, description, detail, status, actionLabel, onAction }: Props = $props();
</script>

<Card class="border-border/60 bg-card/70 shadow-sm transition-colors hover:border-primary/25" size="sm">
  <CardContent class="grid gap-3 py-3 md:grid-cols-[auto_1fr_auto] md:items-center">
    <div class="flex size-10 items-center justify-center rounded-xl bg-muted/70 text-muted-foreground">
      <IconGlyph name={icon} className="h-[18px] w-[18px]" />
    </div>

    <div>
      <h3 class="text-sm font-semibold text-foreground">{title}</h3>
      <p class="mt-1 text-sm leading-5 text-muted-foreground">{description}</p>
      <p class="mt-1.5 text-[13px] leading-5 text-muted-foreground">{detail}</p>
    </div>

    <div class="flex flex-wrap items-center gap-2 md:justify-end">
      <Badge
        label={status === "optional" ? "Not configured" : status}
        tone={status === "optional" ? "optional" : status}
      />
      {#if actionLabel}
        <Button variant="outline" size="sm" type="button" onclick={onAction}>
          {actionLabel}
        </Button>
      {/if}
    </div>
  </CardContent>
</Card>

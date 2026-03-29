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

<Card class="border-border/70 shadow-sm transition-colors hover:border-primary/30">
  <CardContent class="grid gap-4 p-4 md:grid-cols-[auto_1fr_auto] md:items-center">
    <div class="flex size-12 items-center justify-center rounded-xl bg-muted text-muted-foreground">
      <IconGlyph name={icon} className="h-5 w-5" />
    </div>

    <div>
      <h3 class="text-sm font-semibold text-foreground">{title}</h3>
      <p class="mt-1 text-sm leading-6 text-muted-foreground">{description}</p>
      <p class="mt-2 text-[13px] leading-5 text-muted-foreground">{detail}</p>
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

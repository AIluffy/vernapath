<script lang="ts">
  import { Badge } from "~/components/ui/badge/index.js";
  import {
    Card,
    CardContent,
    CardHeader,
    CardTitle,
  } from "~/components/ui/card/index.js";
  import { cn } from "~/lib/utils";

  interface Props {
    active: boolean;
    title: string;
    description: string;
    useCase: string;
    strategy: string;
    onSelect: () => void;
  }

  let { active, title, description, useCase, strategy, onSelect }: Props = $props();
</script>

<button class="h-full text-left" type="button" onclick={onSelect}>
  <Card
    class={cn(
      "h-full border-border/70 transition-colors hover:border-primary/50 hover:bg-accent/20",
      active && "border-primary bg-primary/5 shadow-sm"
    )}
  >
    <CardHeader class="gap-4">
      <div class="flex items-center justify-between gap-3">
        <CardTitle class="text-lg">{title}</CardTitle>
        <Badge variant={active ? "default" : "outline"}>
          {active ? "Selected" : "Available"}
        </Badge>
      </div>
      <p class="text-sm leading-6 text-muted-foreground">{description}</p>
    </CardHeader>

    <CardContent class="grid gap-4 text-sm">
      <div>
        <p class="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
          Best for
        </p>
        <p class="mt-2 leading-6 text-foreground">{useCase}</p>
      </div>
      <div>
        <p class="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
          Provider strategy
        </p>
        <p class="mt-2 leading-6 text-foreground">{strategy}</p>
      </div>
    </CardContent>
  </Card>
</button>

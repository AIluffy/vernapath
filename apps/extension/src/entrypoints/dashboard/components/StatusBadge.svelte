<script lang="ts">
  import { Badge } from "~/components/ui/badge/index.js";

  interface Props {
    label: string;
    tone?: "neutral" | "accent" | "success";
  }

  const toneMap = {
    neutral: "border-border bg-background text-muted-foreground",
    accent: "border-transparent bg-secondary text-secondary-foreground",
    success: "border-transparent bg-primary/10 text-primary",
  } as const;

  let { label, tone = "neutral" }: Props = $props();
</script>

<Badge
  variant="outline"
  class={`rounded-full px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] ${toneMap[tone]}`}
>
  {label}
</Badge>

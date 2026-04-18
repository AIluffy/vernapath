<script lang="ts">
  import { Badge as UiBadge } from "~/components/ui/badge/index.js";

  interface Props {
    label: string;
    tone?: "accent" | "neutral" | "success" | "warning" | "error" | "optional";
  }

  let { label, tone = "neutral" }: Props = $props();

  const toneClasses = {
    accent: "border-transparent bg-secondary text-secondary-foreground",
    neutral: "border-border bg-background text-muted-foreground",
    success: "border-transparent bg-primary/10 text-primary",
    warning: "border-transparent bg-amber-100 text-amber-800",
    error: "border-transparent bg-destructive/10 text-destructive",
    optional: "border-transparent bg-muted text-muted-foreground",
  } as const;
</script>

<UiBadge
  variant="outline"
  class={`rounded-full px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] ${toneClasses[tone]}`}
>
  {label}
</UiBadge>

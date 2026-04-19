<script lang="ts">
  import { Badge } from "~/components/ui/badge/index.js";
  import type { LanguageUiStatus } from "~/lib/domains/language/types";

  interface Props {
    status?: LanguageUiStatus;
  }

  const toneMap = {
    idle: "bg-background text-muted-foreground border-border",
    switching: "bg-secondary text-secondary-foreground border-transparent",
    success: "bg-primary/10 text-primary border-transparent",
    fallback: "bg-amber-100 text-amber-800 border-transparent",
    failed: "bg-destructive/10 text-destructive border-transparent",
  } as const;

  let { status = "idle" }: Props = $props();

  const tone = $derived(toneMap[status]);
  const label = $derived(
    status === "idle"
      ? "Idle"
      : status === "switching"
        ? "Switching"
        : status === "success"
      ? "Success"
      : status === "fallback"
        ? "Fallback"
        : status === "failed"
          ? "Failed"
          : "Idle",
  );
</script>

<Badge variant="outline" class={`px-2.5 py-1 text-xs font-semibold ${tone}`}>
  {label}
</Badge>

<script lang="ts">
  import { Badge } from "~/components/ui/badge/index.js";

  interface Props {
    label: string;
    tone?: "neutral" | "accent" | "success" | "warning" | "danger";
  }

  let { label, tone = "neutral" }: Props = $props();
</script>

<Badge
  variant="outline"
  class="status-badge"
  data-tone={tone}
>
  {label}
</Badge>

<script lang="ts">
  import { Badge } from "~/components/ui/badge/index.js";
  import type { StatusTone } from "../lib/status-display";

  interface Props {
    label: string;
    tone?: StatusTone;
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

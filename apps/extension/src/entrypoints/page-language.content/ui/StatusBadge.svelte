<script lang="ts">
  import type { LanguageUiStatus } from "~/modules/language/types";

  interface Props {
    status?: LanguageUiStatus;
  }

  const toneMap = {
    idle: "bg-stone-100 text-stone-700 border-stone-200",
    switching: "bg-sky-100 text-sky-800 border-sky-200",
    success: "bg-emerald-100 text-emerald-800 border-emerald-200",
    fallback: "bg-amber-100 text-amber-800 border-amber-200",
    failed: "bg-rose-100 text-rose-800 border-rose-200",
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

<span class={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-semibold ${tone}`}>
  {label}
</span>

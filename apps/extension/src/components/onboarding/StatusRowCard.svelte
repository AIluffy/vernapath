<script lang="ts">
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

<div class="grid gap-4 rounded-2xl border border-slate-200 bg-white p-4 transition duration-200 hover:-translate-y-0.5 hover:shadow-[0_22px_50px_-38px_rgba(15,23,42,0.28)] md:grid-cols-[auto_1fr_auto] md:items-center">
  <div class="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-600">
    <IconGlyph name={icon} className="h-5 w-5" />
  </div>

  <div>
    <div class="flex flex-wrap items-center gap-2">
      <h3 class="text-sm font-semibold text-slate-900">{title}</h3>
    </div>
    <p class="mt-1 text-sm leading-6 text-slate-600">{description}</p>
    <p class="mt-2 text-[13px] leading-5 text-slate-500">{detail}</p>
  </div>

  <div class="flex flex-wrap items-center gap-2 md:justify-end">
    <Badge
      label={status === "optional" ? "Not configured" : status}
      tone={status === "optional" ? "optional" : status}
    />
    {#if actionLabel}
      <button
        class="rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-600 transition hover:border-slate-300 hover:bg-slate-50"
        type="button"
        onclick={onAction}
      >
        {actionLabel}
      </button>
    {/if}
  </div>
</div>

<script lang="ts">
  import IconGlyph from "./IconGlyph.svelte";
  import SecondaryButton from "./SecondaryButton.svelte";

  interface Props {
    appName: string;
    onHelp?: () => void;
    onSkip?: () => void;
  }

  let { appName, onHelp, onSkip }: Props = $props();
</script>

<div class="flex flex-wrap items-center justify-between gap-4">
  <div class="flex items-center gap-3">
    <div class="flex h-11 w-11 items-center justify-center rounded-2xl border border-indigo-100 bg-white shadow-[0_16px_40px_-28px_rgba(79,70,229,0.35)]">
      <IconGlyph name="logo" className="h-5 w-5 text-indigo-600" />
    </div>
    <div>
      <div class="text-[11px] font-semibold uppercase tracking-[0.2em] text-slate-400">
        Calm Tech Setup
      </div>
      <div class="text-sm font-semibold text-slate-900">{appName}</div>
    </div>
  </div>

  <div class="flex items-center gap-2">
    <SecondaryButton onclick={onHelp}>
      Help
    </SecondaryButton>
    <button
      class="inline-flex items-center rounded-xl px-3 py-2 text-sm font-semibold text-slate-500 transition hover:bg-white/80 hover:text-slate-700"
      type="button"
      onclick={onSkip}
    >
      Skip
    </button>
  </div>
</div>

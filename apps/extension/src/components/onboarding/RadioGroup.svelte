<script lang="ts">
  import { Label } from "~/components/ui/label/index.js";
  import {
    RadioGroup as UiRadioGroup,
    RadioGroupItem,
  } from "~/components/ui/radio-group/index.js";
  import { cn } from "~/lib/utils";

  export interface RadioOption {
    value: string;
    label: string;
    description: string;
    badgeLabel?: string;
  }

  interface Props {
    name: string;
    value: string;
    options: RadioOption[];
    columns?: 1 | 2;
    onChange?: (value: string) => void;
  }

  let { name, value, options, columns = 1, onChange }: Props = $props();
</script>

<UiRadioGroup
  class={cn("grid gap-3", columns === 2 && "md:grid-cols-2")}
  value={value}
  onValueChange={(nextValue) => onChange?.(nextValue)}
>
  {#each options as option (option.value)}
    <Label
      class={cn(
        "flex cursor-pointer items-start justify-between gap-4 rounded-xl border bg-card p-4 shadow-sm transition-colors hover:border-primary/40 hover:bg-accent/20",
        value === option.value && "border-primary bg-primary/5"
      )}
      for={`${name}-${option.value}`}
    >
      <div class="space-y-1">
        <div class="text-sm font-semibold text-foreground">{option.label}</div>
        <p class="text-sm leading-6 text-muted-foreground">{option.description}</p>
        {#if option.badgeLabel}
          <div class="pt-2">
            <span class="inline-flex rounded-full bg-secondary px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-secondary-foreground">
              {option.badgeLabel}
            </span>
          </div>
        {/if}
      </div>
      <div class="pt-0.5">
        <RadioGroupItem
          id={`${name}-${option.value}`}
          value={option.value}
          aria-label={option.label}
        />
      </div>
    </Label>
  {/each}
</UiRadioGroup>

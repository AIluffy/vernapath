<script lang="ts">
  import { tick } from "svelte";
  import CheckIcon from "@lucide/svelte/icons/check";
  import ChevronDownIcon from "@lucide/svelte/icons/chevrons-up-down";
  import SearchIcon from "@lucide/svelte/icons/search";
  import { Popover, PopoverContent, PopoverTrigger } from "~/components/ui/popover/index.js";
  import { cn } from "~/lib/utils";

  export interface SearchableSelectOption {
    value: string;
    label: string;
    keywords?: string[];
  }

  interface Props {
    value?: string;
    options: SearchableSelectOption[];
    placeholder?: string;
    searchPlaceholder?: string;
    emptyLabel?: string;
    disabled?: boolean;
    triggerClass?: string;
    contentClass?: string;
    usePortal?: boolean;
    id?: string;
    onSelect?: (value: string) => void | Promise<void>;
  }

  let {
    value = $bindable(""),
    options,
    placeholder = "Select an option",
    searchPlaceholder = "Search",
    emptyLabel = "No matching option.",
    disabled = false,
    triggerClass = "",
    contentClass = "",
    usePortal = true,
    id,
    onSelect,
  }: Props = $props();

  let open = $state(false);
  let query = $state("");
  let searchInput: HTMLInputElement | null = null;

  const normalizedQuery = $derived(query.trim().toLowerCase());
  const selectedOption = $derived(options.find((option) => option.value === value) ?? null);
  const visibleOptions = $derived(
    normalizedQuery
      ? options.filter((option) => {
          const haystacks = [option.label, option.value, ...(option.keywords ?? [])]
            .filter(Boolean)
            .map((entry) => entry.toLowerCase());
          return haystacks.some((entry) => entry.includes(normalizedQuery));
        })
      : options,
  );

  function handleSelect(nextValue: string) {
    value = nextValue;
    open = false;
    void onSelect?.(nextValue);
  }

  $effect(() => {
    if (!open) {
      query = "";
      return;
    }

    void tick().then(() => {
      searchInput?.focus();
      searchInput?.select();
    });
  });
</script>

<Popover bind:open>
  <PopoverTrigger
    {id}
    disabled={disabled}
    class={cn(
      "inline-flex w-full items-center justify-between rounded-xl border border-border/70 bg-muted/35 px-3 py-2.5 text-sm text-foreground shadow-none outline-none transition hover:bg-background focus-visible:border-primary/30",
      !selectedOption && "text-muted-foreground",
      triggerClass,
    )}
  >
    <span class="truncate pr-3">{selectedOption?.label ?? placeholder}</span>
    <ChevronDownIcon class="size-4 shrink-0 opacity-60" />
  </PopoverTrigger>

  <PopoverContent
    align="start"
    sideOffset={8}
    {usePortal}
    class={cn(
      "w-[min(19rem,calc(100vw-2rem))] rounded-2xl border border-border bg-popover p-2 text-popover-foreground shadow-lg",
      contentClass,
    )}
  >
    <div class="rounded-xl border border-input bg-muted/40 px-3 py-2">
      <div class="flex items-center gap-2 text-muted-foreground">
        <SearchIcon class="size-4 shrink-0" />
        <input
          bind:this={searchInput}
          bind:value={query}
          class="w-full border-0 bg-transparent p-0 text-sm text-foreground outline-none placeholder:text-muted-foreground"
          type="text"
          autocomplete="off"
          spellcheck={false}
          placeholder={searchPlaceholder}
        />
      </div>
    </div>

    <div class="mt-2 max-h-80 overflow-y-auto pr-1">
      {#if visibleOptions.length === 0}
        <div class="px-3 py-6 text-center text-sm text-muted-foreground">{emptyLabel}</div>
      {:else}
        <div class="flex flex-col gap-0.5">
          {#each visibleOptions as option (option.value)}
            <button
              type="button"
              class={cn(
                "flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-left text-[15px] leading-5 transition-colors",
                option.value === value
                  ? "bg-primary text-primary-foreground"
                  : "text-popover-foreground hover:bg-accent hover:text-accent-foreground",
              )}
              onclick={() => handleSelect(option.value)}
            >
              <span class="min-w-0 flex-1 truncate">{option.label}</span>
              {#if option.value === value}
                <CheckIcon class="size-4 shrink-0" />
              {/if}
            </button>
          {/each}
        </div>
      {/if}
    </div>
  </PopoverContent>
</Popover>

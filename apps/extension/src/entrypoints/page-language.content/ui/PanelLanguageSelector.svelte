<script lang="ts">
  import { onMount, tick } from "svelte";
  import CheckIcon from "@lucide/svelte/icons/check";
  import ChevronDownIcon from "@lucide/svelte/icons/chevron-down";
  import SearchIcon from "@lucide/svelte/icons/search";
  import { getLocaleNativeLabel } from "~/lib/domains/language/normalization/locale-matcher";

  export interface PanelLanguageSelectorOption {
    code: string;
    label: string;
  }

  interface Props {
    value?: string;
    options: PanelLanguageSelectorOption[];
    placeholder?: string;
    searchPlaceholder?: string;
    emptyLabel?: string;
    disabled?: boolean;
    id?: string;
    onSelect?: (value: string) => void | Promise<void>;
  }

  let {
    value = $bindable(""),
    options,
    placeholder = "Choose a language",
    searchPlaceholder = "Search languages",
    emptyLabel = "No language matches this search.",
    disabled = false,
    id,
    onSelect,
  }: Props = $props();

  let open = $state(false);
  let query = $state("");
  let rootElement = $state<HTMLDivElement | null>(null);
  let searchInput = $state<HTMLInputElement | null>(null);

  const normalizedQuery = $derived(query.trim().toLowerCase());
  const normalizedOptions = $derived(
    options.map((option) => {
      const nativeLabel = option.code === "auto" ? option.label : getLocaleNativeLabel(option.code);
      return {
        ...option,
        nativeLabel,
        searchText: [option.code, option.label, nativeLabel].join(" ").toLowerCase(),
      };
    }),
  );
  const selectedOption = $derived(
    normalizedOptions.find((option) => option.code === value) ?? null,
  );
  const visibleOptions = $derived(
    normalizedQuery
      ? normalizedOptions.filter((option) => option.searchText.includes(normalizedQuery))
      : normalizedOptions,
  );

  function closeSelector(): void {
    open = false;
    query = "";
  }

  function toggleSelector(): void {
    if (disabled) {
      return;
    }

    open = !open;
  }

  function handleSelect(code: string): void {
    value = code;
    void onSelect?.(code);
    closeSelector();
  }

  function handleDocumentPointerDown(event: PointerEvent): void {
    if (!open || !rootElement) {
      return;
    }

    if (event.composedPath().includes(rootElement)) {
      return;
    }

    closeSelector();
  }

  function handleEscape(event: KeyboardEvent): void {
    if (event.key !== "Escape" || !open) {
      return;
    }

    event.stopPropagation();
    closeSelector();
  }

  onMount(() => {
    document.addEventListener("pointerdown", handleDocumentPointerDown);
    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("pointerdown", handleDocumentPointerDown);
      document.removeEventListener("keydown", handleEscape);
    };
  });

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

<div bind:this={rootElement} class="panel-language-selector" data-open={open ? "true" : "false"}>
  <button
    {id}
    class="panel-language-selector__trigger"
    type="button"
    aria-expanded={open}
    aria-haspopup="listbox"
    disabled={disabled}
    onclick={toggleSelector}
  >
    <span class="panel-language-selector__trigger-copy">
      {selectedOption?.nativeLabel ?? placeholder}
    </span>
    <ChevronDownIcon
      class={`panel-language-selector__trigger-icon ${open ? "panel-language-selector__trigger-icon--open" : ""}`}
    />
  </button>

  {#if open}
    <div class="panel-language-selector__surface">
      <label class="panel-language-selector__search-shell">
        <SearchIcon class="panel-language-selector__search-icon" />
        <input
          bind:this={searchInput}
          bind:value={query}
          class="panel-language-selector__search-input"
          type="text"
          autocomplete="off"
          spellcheck={false}
          placeholder={searchPlaceholder}
        />
      </label>

      <div class="panel-language-selector__list" role="listbox" aria-label="Language options">
        {#if visibleOptions.length === 0}
          <p class="panel-language-selector__empty">{emptyLabel}</p>
        {:else}
          {#each visibleOptions as option (option.code)}
            <button
              class={`panel-language-selector__option ${option.code === value ? "panel-language-selector__option--selected" : ""}`}
              type="button"
              role="option"
              aria-selected={option.code === value}
              onclick={() => {
                handleSelect(option.code);
              }}
            >
              <span class="panel-language-selector__option-copy">
                <span class="panel-language-selector__option-title">{option.nativeLabel}</span>
                <span class="panel-language-selector__option-meta">{option.label} · {option.code}</span>
              </span>

              {#if option.code === value}
                <CheckIcon class="panel-language-selector__option-check" />
              {/if}
            </button>
          {/each}
        {/if}
      </div>
    </div>
  {/if}
</div>

<style>
  .panel-language-selector {
    display: grid;
    gap: 0.55rem;
    width: 100%;
  }

  .panel-language-selector__trigger {
    display: inline-flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
    width: 100%;
    min-height: 2.75rem;
    padding: 0.72rem 0.9rem;
    border: 1px solid hsl(var(--border) / 0.82);
    border-radius: 0.95rem;
    background: linear-gradient(180deg, hsl(var(--background)), hsl(var(--background) / 0.97));
    color: hsl(var(--foreground));
    text-align: left;
    box-shadow: inset 0 1px 0 hsl(var(--background) / 0.95);
    transition: border-color 160ms ease, box-shadow 160ms ease, background-color 160ms ease;
  }

  .panel-language-selector__trigger:hover:not(:disabled) {
    border-color: hsl(var(--primary) / 0.34);
  }

  .panel-language-selector__trigger:focus-visible {
    outline: 2px solid hsl(var(--primary) / 0.28);
    outline-offset: 2px;
  }

  .panel-language-selector__trigger:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }

  .panel-language-selector__trigger-copy {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 0.92rem;
    font-weight: 600;
  }

  .panel-language-selector__trigger-icon {
    flex: 0 0 auto;
    width: 1rem;
    height: 1rem;
    color: hsl(var(--muted-foreground));
    transition: transform 160ms ease;
  }

  .panel-language-selector__trigger-icon--open {
    transform: rotate(180deg);
  }

  .panel-language-selector__surface {
    display: grid;
    gap: 0.6rem;
    padding: 0.7rem;
    border: 1px solid hsl(var(--border) / 0.82);
    border-radius: 1rem;
    background:
      linear-gradient(180deg, hsl(var(--background) / 0.99), hsl(var(--muted) / 0.18));
    box-shadow: 0 12px 30px -24px rgba(15, 23, 42, 0.5);
  }

  .panel-language-selector__search-shell {
    display: flex;
    align-items: center;
    gap: 0.55rem;
    padding: 0.72rem 0.82rem;
    border: 1px solid hsl(var(--border) / 0.78);
    border-radius: 0.88rem;
    background: hsl(var(--background) / 0.92);
  }

  .panel-language-selector__search-icon {
    flex: 0 0 auto;
    width: 0.95rem;
    height: 0.95rem;
    color: hsl(var(--muted-foreground));
  }

  .panel-language-selector__search-input {
    width: 100%;
    border: 0;
    background: transparent;
    color: hsl(var(--foreground));
    font-size: 0.88rem;
    line-height: 1.2;
    outline: none;
  }

  .panel-language-selector__search-input::placeholder {
    color: hsl(var(--muted-foreground));
  }

  .panel-language-selector__list {
    display: grid;
    gap: 0.35rem;
    max-height: min(14rem, 38vh);
    padding-right: 0.18rem;
    overflow-y: auto;
    overscroll-behavior: contain;
  }

  .panel-language-selector__list::-webkit-scrollbar {
    width: 0.45rem;
  }

  .panel-language-selector__list::-webkit-scrollbar-thumb {
    border-radius: 999px;
    background: hsl(var(--border));
  }

  .panel-language-selector__option {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.8rem;
    width: 100%;
    padding: 0.78rem 0.82rem;
    border: 1px solid hsl(var(--border) / 0.68);
    border-radius: 0.92rem;
    background: hsl(var(--background) / 0.86);
    color: hsl(var(--foreground));
    text-align: left;
    transition: border-color 160ms ease, background-color 160ms ease, transform 160ms ease;
  }

  .panel-language-selector__option:hover {
    border-color: hsl(var(--primary) / 0.34);
    background: hsl(var(--accent) / 0.45);
    transform: translateY(-1px);
  }

  .panel-language-selector__option--selected {
    border-color: hsl(var(--primary) / 0.44);
    background: linear-gradient(180deg, hsl(var(--primary) / 0.18), hsl(var(--accent) / 0.4));
  }

  .panel-language-selector__option-copy {
    display: grid;
    gap: 0.12rem;
    min-width: 0;
  }

  .panel-language-selector__option-title {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 0.95rem;
    font-weight: 700;
    line-height: 1.2;
  }

  .panel-language-selector__option-meta {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 0.73rem;
    line-height: 1.2;
    color: hsl(var(--muted-foreground));
  }

  .panel-language-selector__option-check {
    flex: 0 0 auto;
    width: 1rem;
    height: 1rem;
    color: hsl(var(--primary));
  }

  .panel-language-selector__empty {
    margin: 0;
    padding: 0.95rem 0.4rem 0.55rem;
    text-align: center;
    font-size: 0.82rem;
    color: hsl(var(--muted-foreground));
  }
</style>

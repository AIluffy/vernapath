<script lang="ts">
  import Search from "@lucide/svelte/icons/search";
  import Plus from "@lucide/svelte/icons/plus";
  import ProviderRow from "./ProviderRow.svelte";
  import type { ProviderWorkspaceTone } from "../../lib/settings-page-model";

  export type ProviderFilter = "all" | "local" | "cloud" | "llm";

  export interface ProviderListItem {
    providerId: string;
    name: string;
    typeLabel: string;
    statusLabel: string;
    statusTone: ProviderWorkspaceTone;
    modelSummary: string;
    inUse: boolean;
    connectLabel: string;
    connectDisabled: boolean;
  }

  interface Props {
    items: ProviderListItem[];
    selectedProviderId: string;
    search: string;
    filter: ProviderFilter;
    onSearchChange: (value: string) => void;
    onFilterChange: (value: ProviderFilter) => void;
    onSelect: (providerId: string) => void;
    onConnect: (providerId: string, event: MouseEvent) => void | Promise<void>;
    onAddProvider: () => void;
  }

  const filters = [
    { id: "all", label: "All" },
    { id: "local", label: "Local" },
    { id: "cloud", label: "Cloud" },
    { id: "llm", label: "LLM" },
  ] as const satisfies ReadonlyArray<{ id: ProviderFilter; label: string }>;

  let {
    items,
    selectedProviderId,
    search,
    filter,
    onSearchChange,
    onFilterChange,
    onSelect,
    onConnect,
    onAddProvider,
  }: Props = $props();
</script>

<section class="provider-registry">
  <header class="provider-registry-header">
    <div class="provider-search">
      <Search />
      <input
        type="search"
        value={search}
        placeholder="Search providers"
        oninput={(event) => onSearchChange((event.currentTarget as HTMLInputElement).value)}
      />
    </div>

    <button class="settings-action-button provider-add-button" type="button" onclick={onAddProvider}>
      <Plus />
      Add provider
    </button>
  </header>

  <div class="provider-filter-row" aria-label="Provider filters">
    {#each filters as item (item.id)}
      <button
        class="provider-filter-chip"
        data-active={filter === item.id}
        type="button"
        onclick={() => onFilterChange(item.id)}
      >
        {item.label}
      </button>
    {/each}
  </div>

  <div class="provider-row-list">
    {#if items.length === 0}
      <div class="settings-summary-panel">
        <p class="settings-summary-title">No providers found</p>
        <p class="settings-summary-line">Try a different search or filter.</p>
      </div>
    {:else}
      {#each items as item (item.providerId)}
        <ProviderRow
          {...item}
          selected={selectedProviderId === item.providerId}
          onSelect={onSelect}
          onConnect={onConnect}
        />
      {/each}
    {/if}
  </div>
</section>

<script lang="ts">
  import ChevronDown from "@lucide/svelte/icons/chevron-down";
  import ChevronUp from "@lucide/svelte/icons/chevron-up";
  import Plus from "@lucide/svelte/icons/plus";
  import Search from "@lucide/svelte/icons/search";
  import ProviderRow from "./ProviderRow.svelte";
  import {
    createProviderListGroups,
    type ProviderFilter as ProviderFilterType,
    type ProviderListItem as ProviderListItemType,
  } from "./provider-list-groups";
  import {
    DEFAULT_DASHBOARD_TRANSLATOR,
    type DashboardTranslator,
  } from "../../lib/dashboard-i18n";

  export type ProviderFilter = ProviderFilterType;
  export type ProviderListItem = ProviderListItemType;

  interface Props {
    items: ProviderListItem[];
    selectedProviderId: string;
    search: string;
    filter: ProviderFilter;
    i18n?: DashboardTranslator;
    onSearchChange: (value: string) => void;
    onFilterChange: (value: ProviderFilter) => void;
    onSelect: (providerId: string) => void | Promise<void>;
    onConnect: (providerId: string, event: MouseEvent) => void | Promise<void>;
    onAddProvider: () => void;
  }

  let {
    items,
    selectedProviderId,
    search,
    filter,
    i18n = DEFAULT_DASHBOARD_TRANSLATOR,
    onSearchChange,
    onFilterChange,
    onSelect,
    onConnect,
    onAddProvider,
  }: Props = $props();

  let showMoreProviders = $state(false);

  const filters = $derived([
    { id: "all", label: i18n.t("settings.provider.filter.all") },
    { id: "local", label: i18n.t("settings.provider.filter.local") },
    { id: "cloud", label: i18n.t("settings.provider.filter.cloud") },
    { id: "llm", label: i18n.t("settings.provider.filter.llm") },
  ] as const satisfies ReadonlyArray<{ id: ProviderFilter; label: string }>);

  const hasActiveProviderSearch = $derived(search.trim().length > 0);
  const showAdditionalProviders = $derived(showMoreProviders || hasActiveProviderSearch);
  const providerGroups = $derived(
    createProviderListGroups(items, { expanded: showAdditionalProviders }),
  );

  function toggleMoreProviders() {
    if (hasActiveProviderSearch) {
      return;
    }

    showMoreProviders = !showMoreProviders;
  }
</script>

<section class="provider-registry">
  <header class="provider-registry-header">
    <div class="provider-search">
      <Search />
      <input
        type="search"
        value={search}
        placeholder={i18n.t("settings.provider.search.placeholder")}
        oninput={(event) => onSearchChange((event.currentTarget as HTMLInputElement).value)}
      />
    </div>

    <button class="settings-action-button provider-add-button" type="button" onclick={onAddProvider}>
      <Plus />
      {i18n.t("settings.provider.add")}
    </button>
  </header>

  <div class="provider-filter-row" aria-label={i18n.t("settings.provider.filters.aria")}>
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
        <p class="settings-summary-title">{i18n.t("settings.provider.noFound.title")}</p>
        <p class="settings-summary-line">{i18n.t("settings.provider.noFound.copy")}</p>
      </div>
    {:else}
      {#if providerGroups.connected.length > 0}
        <section class="provider-list-section" aria-labelledby="connected-providers-heading">
          <h3 id="connected-providers-heading" class="provider-list-heading">
            {i18n.t("settings.provider.connectedHeading")}
          </h3>
          <div class="provider-section-list">
            {#each providerGroups.connected as item (item.providerId)}
              <ProviderRow
                {...item}
                selected={selectedProviderId === item.providerId}
                onSelect={onSelect}
                onConnect={onConnect}
                {i18n}
              />
            {/each}
          </div>
        </section>
      {/if}

      {#if providerGroups.popular.length > 0}
        <section class="provider-list-section" aria-labelledby="popular-providers-heading">
          <h3 id="popular-providers-heading" class="provider-list-heading">
            {i18n.t("settings.provider.popularHeading")}
          </h3>
          <div class="provider-section-list">
            {#each providerGroups.popular as item (item.providerId)}
              <ProviderRow
                {...item}
                selected={selectedProviderId === item.providerId}
                onSelect={onSelect}
                onConnect={onConnect}
                {i18n}
              />
            {/each}
          </div>
        </section>
      {/if}

      {#if providerGroups.additional.length > 0}
        <section class="provider-list-section" aria-labelledby="more-providers-heading">
          <button
            id="more-providers-heading"
            class="provider-more-heading"
            type="button"
            aria-expanded={showAdditionalProviders}
            aria-controls="more-providers-list"
            onclick={toggleMoreProviders}
          >
            <span class="provider-more-heading-copy">
              <span class="provider-list-heading">{i18n.t("settings.provider.moreHeading")}</span>
              <span class="provider-more-count">{providerGroups.additional.length}</span>
            </span>
            {#if showAdditionalProviders}
              <ChevronUp />
            {:else}
              <ChevronDown />
            {/if}
          </button>

          {#if providerGroups.visibleAdditional.length > 0}
            <div id="more-providers-list" class="provider-section-list">
              {#each providerGroups.visibleAdditional as item (item.providerId)}
                <ProviderRow
                  {...item}
                  selected={selectedProviderId === item.providerId}
                  onSelect={onSelect}
                  onConnect={onConnect}
                  {i18n}
                />
              {/each}
            </div>
          {/if}
        </section>
      {/if}
    {/if}
  </div>
</section>

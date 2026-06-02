<script lang="ts">
  import type { Component } from "svelte";
  import type { SettingsSectionId, SettingsSectionMeta } from "../settings-sections";
  import {
    DEFAULT_DASHBOARD_TRANSLATOR,
    type DashboardTranslator,
  } from "../lib/dashboard-i18n";

  type SidebarItem = SettingsSectionMeta & {
    icon: Component<{ class?: string }>;
  };

  interface Props {
    items: SidebarItem[];
    activeId: SettingsSectionId;
    i18n?: DashboardTranslator;
    onSelect: (id: SettingsSectionId) => void;
  }

  let { items, activeId, i18n = DEFAULT_DASHBOARD_TRANSLATOR, onSelect }: Props = $props();
</script>

<aside class="settings-sidebar">
  <div class="settings-sidebar-header">
    <p class="eyebrow">{i18n.t("settings.sidebar.eyebrow")}</p>
    <h1 class="settings-sidebar-title">{i18n.t("settings.sidebar.title")}</h1>
    <p class="settings-sidebar-description">{i18n.t("settings.sidebar.description")}</p>
  </div>

  <nav class="settings-nav" aria-label={i18n.t("settings.sidebar.aria")}>
    {#each items as item (item.id)}
      <button
        class="settings-nav-button"
        data-active={activeId === item.id}
        type="button"
        onclick={() => onSelect(item.id)}
      >
        <span class="settings-nav-icon">
          <item.icon class="size-4 shrink-0" />
        </span>

        <span class="settings-nav-copy">
          <span class="settings-nav-copy-line">
            <span class="settings-nav-label">{item.label}</span>
            {#if item.sidebarBadge}
              <span class="settings-nav-badge">{item.sidebarBadge}</span>
            {/if}
          </span>
          <span class="settings-nav-description">{item.eyebrow}</span>
        </span>
      </button>
    {/each}
  </nav>
</aside>

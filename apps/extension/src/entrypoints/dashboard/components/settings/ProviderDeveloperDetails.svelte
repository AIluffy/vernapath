<script lang="ts">
  import type { ProviderWorkspaceConfigItemModel } from "../../lib/settings-page-model";
  import {
    DEFAULT_DASHBOARD_TRANSLATOR,
    type DashboardTranslator,
  } from "../../lib/dashboard-i18n";
  import {
    getProviderStatusDisplayLabel,
    getProviderTypeLabel,
  } from "../../lib/settings-page-provider-display";

  interface Props {
    item: ProviderWorkspaceConfigItemModel;
    i18n?: DashboardTranslator;
  }

  let { item, i18n = DEFAULT_DASHBOARD_TRANSLATOR }: Props = $props();
</script>

<div class="settings-status-kv provider-config-kv">
  <div class="settings-status-kv-row">
    <span>{i18n.t("settings.provider.status")}</span>
    <strong>{getProviderStatusDisplayLabel(item, i18n)}</strong>
  </div>
  <div class="settings-status-kv-row">
    <span>{i18n.t("settings.provider.connection")}</span>
    <strong>{item.connect.hasCredential ? i18n.t("provider.connection.configured") : item.connect.title}</strong>
  </div>
  {#if item.translationProvider}
    <div class="settings-status-kv-row">
      <span>{i18n.t("settings.provider.class")}</span>
      <strong>{getProviderTypeLabel(item, i18n)}</strong>
    </div>
    <div class="settings-status-kv-row">
      <span>{i18n.t("settings.provider.model")}</span>
      <strong>{item.translationProvider.model || i18n.t("settings.provider.notConfigured")}</strong>
    </div>
    <div class="settings-status-kv-row">
      <span>{i18n.t("settings.provider.runtimeDetail")}</span>
      <strong>{item.translationProvider.detail}</strong>
    </div>
  {/if}
  {#if item.aiProvider?.healthError}
    <div class="settings-status-kv-row">
      <span>{i18n.t("settings.provider.healthError")}</span>
      <strong>{item.aiProvider.healthError}</strong>
    </div>
  {/if}
</div>

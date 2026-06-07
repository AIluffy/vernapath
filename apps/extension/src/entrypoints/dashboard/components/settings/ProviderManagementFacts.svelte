<script lang="ts">
  import type { ProviderWorkspaceConfigItemModel } from "../../lib/settings-page-model";
  import {
    DEFAULT_DASHBOARD_TRANSLATOR,
    type DashboardTranslator,
  } from "../../lib/dashboard-i18n";
  import {
    getProviderEnabledLabel,
    getProviderEnabledTone,
    getProviderEngineTypeSummary,
    getProviderLanguagePackageLabel,
    getProviderModelStatusLabel,
    getProviderModelStatusTone,
    getProviderNetworkRequirementLabel,
    getProviderRuntimeLocationLabel,
  } from "../../lib/settings-page-provider-display";
  import StatusBadge from "../StatusBadge.svelte";

  interface Props {
    item: ProviderWorkspaceConfigItemModel;
    i18n?: DashboardTranslator;
  }

  let { item, i18n = DEFAULT_DASHBOARD_TRANSLATOR }: Props = $props();
</script>

<div class="provider-management-info-list">
  <div class="provider-management-info-row">
    <span>{i18n.t("settings.provider.runtimeLocation")}</span>
    <strong>{getProviderRuntimeLocationLabel(item, i18n)}</strong>
  </div>
  <div class="provider-management-info-row">
    <span>{i18n.t("settings.provider.networkRequired")}</span>
    <strong>{getProviderNetworkRequirementLabel(item, i18n)}</strong>
  </div>
  <div class="provider-management-info-row">
    <span>{i18n.t("settings.provider.engineType")}</span>
    <strong>{getProviderEngineTypeSummary(item, i18n)}</strong>
  </div>
  <div class="provider-management-info-row">
    <span>{i18n.t("settings.provider.enabledStatus")}</span>
    <StatusBadge label={getProviderEnabledLabel(item, i18n)} tone={getProviderEnabledTone(item)} />
  </div>
  <div class="provider-management-info-row">
    <span>{i18n.t("settings.provider.languagePackage")}</span>
    <strong>{getProviderLanguagePackageLabel(item, i18n)}</strong>
  </div>
  <div class="provider-management-info-row">
    <span>{i18n.t("settings.provider.modelStatus")}</span>
    <StatusBadge label={getProviderModelStatusLabel(item, i18n)} tone={getProviderModelStatusTone(item)} />
  </div>
</div>

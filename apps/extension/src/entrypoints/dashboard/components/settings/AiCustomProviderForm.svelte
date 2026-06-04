<script lang="ts">
  import type { OpenAiCompatibleProviderConfig } from "~/lib/domains/ai/types";
  import {
    DEFAULT_DASHBOARD_TRANSLATOR,
    type DashboardTranslator,
  } from "../../lib/dashboard-i18n";

  interface Props {
    onAiCustomProviderChange?: (config: OpenAiCompatibleProviderConfig) => void | Promise<void>;
    i18n?: DashboardTranslator;
  }

  let {
    onAiCustomProviderChange,
    i18n = DEFAULT_DASHBOARD_TRANSLATOR,
  }: Props = $props();
  let customProviderId = $state("");
  let customProviderLabel = $state("");
  let customProviderBaseUrl = $state("");
  let customProviderDefaultModel = $state("");

  async function handleAddCustomProvider() {
    const providerId = customProviderId.trim();
    const baseUrl = customProviderBaseUrl.trim();
    if (!providerId || !baseUrl || !onAiCustomProviderChange) {
      return;
    }

    await onAiCustomProviderChange({
      providerId,
      label: customProviderLabel.trim() || providerId,
      baseUrl,
      defaultModel: customProviderDefaultModel.trim() || undefined,
    });

    customProviderId = "";
    customProviderLabel = "";
    customProviderBaseUrl = "";
    customProviderDefaultModel = "";
  }
</script>

<div class="settings-summary-panel">
  <p class="settings-summary-title">{i18n.t("settings.provider.custom.title")}</p>
  <div class="settings-control-stack mt-4">
    <input
      class="settings-input"
      bind:value={customProviderId}
      placeholder={i18n.t("settings.provider.custom.idPlaceholder")}
    />
    <input
      class="settings-input"
      bind:value={customProviderLabel}
      placeholder={i18n.t("settings.provider.custom.labelPlaceholder")}
    />
    <input class="settings-input" bind:value={customProviderBaseUrl} placeholder="https://api.example.com/v1" />
    <input
      class="settings-input"
      bind:value={customProviderDefaultModel}
      placeholder={i18n.t("settings.provider.custom.defaultModelPlaceholder")}
    />
    <button
      class="settings-action-button settings-action-button--primary"
      type="button"
      onclick={handleAddCustomProvider}
    >
      {i18n.t("settings.provider.custom.save")}
    </button>
  </div>
</div>

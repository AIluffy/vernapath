<script lang="ts">
  import type { OpenAiCompatibleProviderConfig } from "~/lib/domains/ai/types";
  import SettingsSectionHeader from "../SettingsSectionHeader.svelte";
  import type { ProvidersExperimentalModel } from "../../lib/settings-page-model";
  import AiCustomProviderForm from "./AiCustomProviderForm.svelte";
  import AiProviderCard from "./AiProviderCard.svelte";

  interface Props {
    value: ProvidersExperimentalModel;
    onAiProviderEnabledChange?: (providerId: string, value: boolean) => void | Promise<void>;
    onAiCustomProviderChange?: (config: OpenAiCompatibleProviderConfig) => void | Promise<void>;
    onAiProviderBaseUrlChange?: (providerId: string, value: string) => void | Promise<void>;
    onAiProviderDefaultModelChange?: (providerId: string, value: string) => void | Promise<void>;
    onAiProviderApiKeyChange?: (providerId: string, value: string) => void | Promise<void>;
    onRefreshAiProviderHealth?: (providerId: string) => void | Promise<void>;
    onClearAiProviderApiKey?: (providerId: string) => void | Promise<void>;
    onRemoveAiCustomProvider?: (providerId: string) => void | Promise<void>;
  }

  let {
    value,
    onAiProviderEnabledChange,
    onAiCustomProviderChange,
    onAiProviderBaseUrlChange,
    onAiProviderDefaultModelChange,
    onAiProviderApiKeyChange,
    onRefreshAiProviderHealth,
    onClearAiProviderApiKey,
    onRemoveAiCustomProvider,
  }: Props = $props();
</script>

<div class="settings-group">
  <SettingsSectionHeader
    title="AI Catalog Providers"
    description="Catalog-backed providers combine models.dev metadata, local overlays, custom OpenAI-compatible providers, separate credentials, and separate health snapshots."
  />

  <div class="settings-status-grid">
    {#each value.ai.providers as provider (provider.id)}
      <AiProviderCard
        {provider}
        customProviders={value.customProviders}
        {onAiProviderEnabledChange}
        {onAiCustomProviderChange}
        {onAiProviderBaseUrlChange}
        {onAiProviderDefaultModelChange}
        {onAiProviderApiKeyChange}
        {onRefreshAiProviderHealth}
        {onClearAiProviderApiKey}
        {onRemoveAiCustomProvider}
      />
    {/each}
  </div>

  <AiCustomProviderForm {onAiCustomProviderChange} />
</div>

<script lang="ts">
  import type { OpenAiCompatibleProviderConfig } from "~/lib/domains/ai/types";

  interface Props {
    onAiCustomProviderChange?: (config: OpenAiCompatibleProviderConfig) => void | Promise<void>;
  }

  let { onAiCustomProviderChange }: Props = $props();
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
  <p class="settings-summary-title">Add custom OpenAI-compatible provider</p>
  <div class="settings-control-stack mt-4">
    <input class="settings-input" bind:value={customProviderId} placeholder="Provider ID, for example my-gateway" />
    <input class="settings-input" bind:value={customProviderLabel} placeholder="Display label" />
    <input class="settings-input" bind:value={customProviderBaseUrl} placeholder="https://api.example.com/v1" />
    <input class="settings-input" bind:value={customProviderDefaultModel} placeholder="Default model ID" />
    <button class="settings-action-button" type="button" onclick={handleAddCustomProvider}>
      Save custom provider
    </button>
  </div>
</div>

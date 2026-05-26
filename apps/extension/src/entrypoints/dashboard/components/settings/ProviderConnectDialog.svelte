<script lang="ts">
  import ArrowLeft from "@lucide/svelte/icons/arrow-left";
  import KeyRound from "@lucide/svelte/icons/key-round";
  import X from "@lucide/svelte/icons/x";
  import { Button } from "~/components/ui/button/index.js";
  import { Input } from "~/components/ui/input/index.js";
  import type { TranslationProviderId } from "~/lib/domains/translation/providers/base";
  import type { createSettingsActionHandlers } from "../../lib/settings-action-handlers";
  import type { ProviderWorkspaceConfigItemModel } from "../../lib/settings-page-model";

  type ProviderWorkspaceActions = ReturnType<typeof createSettingsActionHandlers>["providerWorkspace"];

  interface Props {
    item: ProviderWorkspaceConfigItemModel;
    actions: ProviderWorkspaceActions;
    onClose: () => void;
  }

  let { item, actions, onClose }: Props = $props();

  let apiKeyValue = $state("");
  let baseUrlValue = $state("");
  let modelValue = $state("");

  const baseUrlField = $derived(
    item.fallbackProvider?.configFields.find((field) => field.key === "baseUrl"),
  );
  const modelField = $derived(
    item.fallbackProvider?.configFields.find((field) => field.key === "model"),
  );

  $effect(() => {
    apiKeyValue = item.connect.kind === "fallback-api-key"
      ? item.connect.fallbackApiKeyValue ?? ""
      : "";
    baseUrlValue = String(baseUrlField?.value ?? "");
    modelValue = String(modelField?.value ?? "");
  });

  function providerId(): TranslationProviderId {
    return item.providerId as TranslationProviderId;
  }

  async function runRuntimeAction() {
    const webllmAction = item.fallbackProvider?.webllmModelLoad?.action;
    const wasmAction = item.fallbackProvider?.wasmNmtModelLoad?.action;

    if (item.providerId === "webllm") {
      if (webllmAction === "retry") {
        await actions.onRetryWebLlm();
      } else {
        await actions.onInitializeWebLlm();
      }
      return;
    }

    if (item.providerId === "wasm-nmt") {
      if (wasmAction === "retry") {
        await actions.onRetryWasm();
      } else {
        await actions.onInitializeWasm();
      }
    }
  }

  async function saveEndpointFields() {
    if (baseUrlField && baseUrlValue !== String(baseUrlField.value ?? "")) {
      await actions.onProviderConfigFieldChange(providerId(), "baseUrl", baseUrlValue);
    }

    if (modelField && modelValue !== String(modelField.value ?? "")) {
      await actions.onProviderConfigFieldChange(
        providerId(),
        "model",
        modelValue,
        Boolean(item.fallbackProvider?.isSelected),
      );
    }
  }

  async function handleSubmit() {
    if (item.connect.kind === "ai-api-key") {
      await actions.onConnectAiProviderApiKey(item.providerId, apiKeyValue);
    } else if (item.connect.kind === "fallback-api-key") {
      await actions.onConnectFallbackApiKey(providerId(), apiKeyValue);
    } else if (item.connect.kind === "runtime") {
      await runRuntimeAction();
    } else if (item.connect.kind === "endpoint") {
      await saveEndpointFields();
      if (item.providerId === "ollama") {
        await actions.onTestOllamaConnection();
      } else if (item.aiProvider) {
        await actions.onRefreshAiProviderHealth(item.providerId);
      }
    }

    onClose();
  }
</script>

<div class="provider-connect-overlay" role="presentation" onclick={onClose}>
  <div
    class="provider-connect-dialog"
    role="dialog"
    aria-modal="true"
    aria-labelledby="provider-connect-title"
    tabindex="-1"
    onclick={(event) => event.stopPropagation()}
    onkeydown={(event) => event.stopPropagation()}
  >
    <div class="provider-connect-toolbar">
      <Button variant="ghost" size="icon-sm" type="button" onclick={onClose}>
        <ArrowLeft />
        <span class="sr-only">Back</span>
      </Button>
      <Button variant="ghost" size="icon-sm" type="button" onclick={onClose}>
        <X />
        <span class="sr-only">Close</span>
      </Button>
    </div>

    <div class="provider-connect-title-row">
      <div class="provider-connect-mark">
        <KeyRound />
      </div>
      <div>
        <h3 id="provider-connect-title" class="provider-connect-title">{item.connect.title}</h3>
        <p class="provider-connect-provider">{item.label}</p>
      </div>
    </div>

    <p class="provider-connect-copy">{item.connect.description}</p>

    {#if item.connect.kind === "ai-api-key" || item.connect.kind === "fallback-api-key"}
      {#if item.connect.credentialMasked}
        <p class="provider-connect-note">Stored key: {item.connect.credentialMasked}</p>
      {/if}
      <label class="provider-connect-field">
        <span>{item.label} API key</span>
        <Input
          type="password"
          bind:value={apiKeyValue}
          placeholder={item.connect.hasCredential ? "Enter a new key to replace it" : "API key"}
        />
      </label>
    {:else if item.connect.kind === "endpoint"}
      {#if baseUrlField}
        <label class="provider-connect-field">
          <span>{baseUrlField.label}</span>
          <Input type="url" bind:value={baseUrlValue} placeholder={baseUrlField.placeholder} />
        </label>
      {/if}
      {#if modelField}
        <label class="provider-connect-field">
          <span>{modelField.label}</span>
          <Input bind:value={modelValue} placeholder={modelField.placeholder} />
        </label>
      {/if}
    {:else if item.connect.kind === "runtime"}
      <div class="provider-connect-runtime">
        <p>{item.fallbackProvider?.webllmModelLoad?.detail ?? item.fallbackProvider?.wasmNmtModelLoad?.detail}</p>
      </div>
    {/if}

    <div class="provider-connect-actions">
      <Button variant="outline" type="button" onclick={onClose}>Cancel</Button>
      <Button type="button" onclick={handleSubmit}>{item.connect.primaryLabel}</Button>
    </div>
  </div>
</div>

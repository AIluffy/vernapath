<script lang="ts">
  import ArrowLeft from "@lucide/svelte/icons/arrow-left";
  import KeyRound from "@lucide/svelte/icons/key-round";
  import X from "@lucide/svelte/icons/x";
  import { Button } from "~/components/ui/button/index.js";
  import { Input } from "~/components/ui/input/index.js";
  import type { TranslationProviderId } from "~/lib/domains/translation/providers/base";
  import type { createSettingsActionHandlers } from "../../lib/settings-action-handlers";
  import type { ProviderWorkspaceConfigItemModel } from "../../lib/settings-page-model";
  import StatusBadge from "../StatusBadge.svelte";

  type ProviderWorkspaceActions = ReturnType<typeof createSettingsActionHandlers>["providerWorkspace"];

  interface Props {
    item: ProviderWorkspaceConfigItemModel;
    actions: ProviderWorkspaceActions;
    onClose: () => void;
  }

  let { item, actions, onClose }: Props = $props();

  let apiKeyDraft = $state<string | null>(null);
  let baseUrlDraft = $state<string | null>(null);
  let modelDraft = $state<string | null>(null);
  let submitting = $state(false);

  const baseUrlField = $derived(
    item.fallbackProvider?.configFields.find((field) => field.key === "baseUrl"),
  );
  const modelField = $derived(
    item.fallbackProvider?.configFields.find((field) => field.key === "model"),
  );
  const runtimeLoad = $derived(
    item.fallbackProvider?.webllmModelLoad ?? item.fallbackProvider?.wasmNmtModelLoad ?? null,
  );
  const apiKeyValue = $derived(apiKeyDraft ?? getInitialApiKeyValue(item));
  const baseUrlValue = $derived(baseUrlDraft ?? getInitialConfigFieldValue(item, "baseUrl"));
  const modelValue = $derived(modelDraft ?? getInitialConfigFieldValue(item, "model"));
  const runtimeTitle = $derived(
    item.providerId === "wasm-nmt" ? "WASM NMT language pair" : "Browser local model",
  );
  const runtimeSubject = $derived(
    item.fallbackProvider?.wasmNmtModelLoad?.pairLabel ??
      item.fallbackProvider?.webllmModelLoad?.model ??
      item.label,
  );
  const runtimeTone = $derived<"neutral" | "accent" | "success">(
    runtimeLoad?.ready ? "success" : runtimeLoad?.busy ? "accent" : "neutral",
  );
  const runtimeBusy = $derived(Boolean(item.connect.kind === "runtime" && runtimeLoad?.busy));
  const submitDisabled = $derived(submitting || runtimeBusy);
  const primaryLabel = $derived(
    runtimeBusy && runtimeLoad ? runtimeLoad.statusLabel : item.connect.primaryLabel,
  );

  function getInitialApiKeyValue(nextItem: ProviderWorkspaceConfigItemModel): string {
    return nextItem.connect.kind === "fallback-api-key"
      ? nextItem.connect.fallbackApiKeyValue ?? ""
      : "";
  }

  function getInitialConfigFieldValue(
    nextItem: ProviderWorkspaceConfigItemModel,
    fieldKey: string,
  ): string {
    return String(
      nextItem.fallbackProvider?.configFields.find((field) => field.key === fieldKey)?.value ?? "",
    );
  }

  function providerId(): TranslationProviderId {
    return item.providerId as TranslationProviderId;
  }

  function didActionSucceed(result: unknown): boolean {
    return result !== false;
  }

  async function runRuntimeAction(): Promise<boolean> {
    if (item.providerId === "webllm") {
      return didActionSucceed(await actions.onConnectWebLlmRuntime());
    }

    if (item.providerId === "wasm-nmt") {
      return didActionSucceed(await actions.onConnectWasmNmtRuntime());
    }

    return true;
  }

  async function saveEndpointFields(): Promise<boolean> {
    if (baseUrlField && baseUrlValue !== String(baseUrlField.value ?? "")) {
      const result = await actions.onProviderConfigFieldChange(providerId(), "baseUrl", baseUrlValue);
      if (!didActionSucceed(result)) {
        return false;
      }
    }

    if (modelField && modelValue !== String(modelField.value ?? "")) {
      const result = await actions.onProviderConfigFieldChange(
        providerId(),
        "model",
        modelValue,
        Boolean(item.fallbackProvider?.isSelected),
      );
      if (!didActionSucceed(result)) {
        return false;
      }
    }

    return true;
  }

  async function handleSubmit() {
    if (submitDisabled) {
      return;
    }

    submitting = true;
    try {
      let succeeded = true;

      if (item.connect.kind === "ai-api-key") {
        succeeded = didActionSucceed(
          await actions.onConnectAiProviderApiKey(item.providerId, apiKeyValue),
        );
      } else if (item.connect.kind === "fallback-api-key") {
        succeeded = didActionSucceed(
          await actions.onConnectFallbackApiKey(providerId(), apiKeyValue),
        );
      } else if (item.connect.kind === "runtime") {
        succeeded = await runRuntimeAction();
      } else if (item.connect.kind === "endpoint") {
        succeeded = await saveEndpointFields();
        if (succeeded && item.providerId === "ollama") {
          succeeded = didActionSucceed(await actions.onTestOllamaConnection());
        } else if (item.aiProvider) {
          succeeded = didActionSucceed(await actions.onRefreshAiProviderHealth(item.providerId));
        }
      }

      if (succeeded) {
        onClose();
      }
    } finally {
      submitting = false;
    }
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
          value={apiKeyValue}
          placeholder={item.connect.hasCredential ? "Enter a new key to replace it" : "API key"}
          oninput={(event) => (apiKeyDraft = (event.currentTarget as HTMLInputElement).value)}
        />
      </label>
    {:else if item.connect.kind === "endpoint"}
      {#if baseUrlField}
        <label class="provider-connect-field">
          <span>{baseUrlField.label}</span>
          <Input
            type="url"
            value={baseUrlValue}
            placeholder={baseUrlField.placeholder}
            oninput={(event) => (baseUrlDraft = (event.currentTarget as HTMLInputElement).value)}
          />
        </label>
      {/if}
      {#if modelField}
        <label class="provider-connect-field">
          <span>{modelField.label}</span>
          <Input
            value={modelValue}
            placeholder={modelField.placeholder}
            oninput={(event) => (modelDraft = (event.currentTarget as HTMLInputElement).value)}
          />
        </label>
      {/if}
    {:else if item.connect.kind === "runtime"}
      <div class="provider-connect-runtime">
        {#if runtimeLoad}
          <div class="settings-status-header">
            <div class="min-w-0">
              <p class="settings-status-title">{runtimeTitle}</p>
              <p class="settings-status-copy">{runtimeSubject}</p>
            </div>
            <StatusBadge label={runtimeLoad.statusLabel} tone={runtimeTone} />
          </div>
          {#if runtimeLoad.busy}
            <div class="settings-progress">
              <div class="settings-progress-header">
                <span>{runtimeLoad.progressLabel ?? runtimeLoad.detail}</span>
                <strong>{runtimeLoad.progressPercent}%</strong>
              </div>
              <div class="settings-progress-track" aria-hidden="true">
                <div
                  class="settings-progress-bar"
                  style={`width: ${runtimeLoad.progressPercent}%`}
                ></div>
              </div>
            </div>
          {:else}
            <p>{runtimeLoad.detail}</p>
          {/if}
        {:else}
          <p>{item.connect.description}</p>
        {/if}
      </div>
    {/if}

    <div class="provider-connect-actions">
      <Button variant="outline" type="button" onclick={onClose}>Cancel</Button>
      <Button type="button" disabled={submitDisabled} onclick={handleSubmit}>{primaryLabel}</Button>
    </div>
  </div>
</div>

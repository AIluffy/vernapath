<script lang="ts">
  import ArrowLeft from "@lucide/svelte/icons/arrow-left";
  import ExternalLink from "@lucide/svelte/icons/external-link";
  import KeyRound from "@lucide/svelte/icons/key-round";
  import X from "@lucide/svelte/icons/x";
  import { Button } from "~/components/ui/button/index.js";
  import { Input } from "~/components/ui/input/index.js";
  import type { TranslationProviderId } from "~/lib/domains/translation/providers/registry";
  import type { createSettingsActionHandlers } from "../../lib/settings-action-handlers";
  import type { ProviderWorkspaceConfigItemModel } from "../../lib/settings-page-model";
  import StatusBadge from "../StatusBadge.svelte";
  import {
    DEFAULT_DASHBOARD_TRANSLATOR,
    type DashboardTranslator,
  } from "../../lib/dashboard-i18n";
  import { getRuntimeStatusLabel, getRuntimeStatusTone } from "../../lib/status-display";

  type ProviderWorkspaceActions = ReturnType<typeof createSettingsActionHandlers>["providerWorkspace"];

  interface Props {
    item: ProviderWorkspaceConfigItemModel;
    actions: ProviderWorkspaceActions;
    onClose: () => void;
    i18n?: DashboardTranslator;
  }

  let { item, actions, onClose, i18n = DEFAULT_DASHBOARD_TRANSLATOR }: Props = $props();

  let apiKeyDraft = $state<string | null>(null);
  let baseUrlDraft = $state<string | null>(null);
  let modelDraft = $state<string | null>(null);
  let openAiAuthMethod = $state<"oauth" | "api-key">("oauth");
  let openAiDeviceAuthorization = $state<
    Awaited<ReturnType<ProviderWorkspaceActions["onStartOpenAiOAuthDeviceCode"]>> | null
  >(null);
  let openAiOAuthError = $state("");
  let localServerPrompt = $state("");
  let submitting = $state(false);

  const baseUrlField = $derived(
    item.translationProvider?.configFields.find((field) => field.key === "baseUrl"),
  );
  const modelField = $derived(
    item.translationProvider?.configFields.find((field) => field.key === "model"),
  );
  const runtimeLoad = $derived(
    item.translationProvider?.webllmModelLoad ?? item.translationProvider?.wasmNmtModelLoad ?? null,
  );
  const apiKeyValue = $derived(apiKeyDraft ?? getInitialApiKeyValue(item));
  const baseUrlValue = $derived(baseUrlDraft ?? getInitialConfigFieldValue(item, "baseUrl"));
  const modelValue = $derived(modelDraft ?? getInitialConfigFieldValue(item, "model"));
  const runtimeTitle = $derived(
    item.providerId === "wasm-nmt"
      ? i18n.t("settings.provider.runtime.wasmTitle")
      : i18n.t("settings.provider.runtime.browserTitle"),
  );
  const runtimeSubject = $derived(
    item.translationProvider?.wasmNmtModelLoad?.pairLabel ??
      item.translationProvider?.webllmModelLoad?.model ??
      item.label,
  );
  const runtimeTone = $derived(getRuntimeStatusTone(runtimeLoad?.status));
  const runtimeBusy = $derived(Boolean(item.connect.kind === "runtime" && runtimeLoad?.busy));
  const submitDisabled = $derived(submitting || runtimeBusy);
  const supportsOpenAiOAuth = $derived(
    item.providerId === "openai" && item.connect.kind === "ai-api-key",
  );
  const showApiKeyForm = $derived(!supportsOpenAiOAuth || openAiAuthMethod === "api-key");
  const primaryLabel = $derived(
    openAiDeviceAuthorization
      ? i18n.t("settings.provider.openAiCompleted")
      : supportsOpenAiOAuth && openAiAuthMethod === "oauth"
        ? i18n.t("settings.provider.connect.openAi")
        : runtimeBusy && runtimeLoad
          ? getRuntimeStatusLabel(runtimeLoad.status, i18n)
          : item.connect.primaryLabel,
  );
  const localServerEndpoint = $derived(baseUrlValue || item.aiProvider?.baseUrl || "");
  const localServerStatusLabel = $derived(
    item.connect.hasCredential
      ? i18n.t("settings.provider.serverReachable")
      : i18n.t("settings.provider.serverNotDetected"),
  );
  const localServerTone = $derived<"neutral" | "accent" | "success">(
    item.connect.hasCredential ? "success" : "neutral",
  );
  const localServerHelp = $derived(
    item.providerId === "lmstudio"
      ? i18n.t("settings.provider.connect.lmstudioHelp")
      : item.providerId === "ollama"
        ? i18n.t("settings.provider.connect.ollamaHelp")
        : i18n.t("settings.provider.connect.localServerHelp"),
  );

  function getInitialApiKeyValue(nextItem: ProviderWorkspaceConfigItemModel): string {
    return nextItem.connect.kind === "translation-api-key"
      ? nextItem.connect.translationApiKeyValue ?? ""
      : "";
  }

  function getInitialConfigFieldValue(
    nextItem: ProviderWorkspaceConfigItemModel,
    fieldKey: string,
  ): string {
    return String(
      nextItem.translationProvider?.configFields.find((field) => field.key === fieldKey)?.value ?? "",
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

  async function connectLocalServerProvider(): Promise<boolean> {
    localServerPrompt = "";
    const result = await actions.onConnectLocalServerProvider(providerId());
    if (didActionSucceed(result)) {
      return true;
    }

    localServerPrompt = localServerHelp;
    return false;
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
        Boolean(item.translationProvider?.isActive),
      );
      if (!didActionSucceed(result)) {
        return false;
      }
    }

    return true;
  }

  function describeError(error: unknown, fallback: string): string {
    return error instanceof Error ? error.message : fallback;
  }

  function openDeviceVerificationUrl(verificationUrl: string) {
    globalThis.open?.(verificationUrl, "_blank", "noopener,noreferrer");
  }

  async function startOpenAiDeviceCodeFallback(): Promise<boolean> {
    try {
      openAiDeviceAuthorization = await actions.onStartOpenAiOAuthDeviceCode();
      openAiOAuthError = "";
      openDeviceVerificationUrl(openAiDeviceAuthorization.verificationUrl);
    } catch (error) {
      openAiOAuthError = describeError(error, i18n.t("settings.provider.openAiDeviceError"));
    }

    return false;
  }

  async function connectOpenAiOAuth(): Promise<boolean> {
    openAiOAuthError = "";
    const result = await actions.onConnectOpenAiOAuth();
    if (didActionSucceed(result)) {
      return true;
    }

    return startOpenAiDeviceCodeFallback();
  }

  async function completeOpenAiDeviceCode(): Promise<boolean> {
    if (!openAiDeviceAuthorization) {
      return false;
    }

    const result = await actions.onConnectOpenAiOAuthDeviceCode(openAiDeviceAuthorization);
    return didActionSucceed(result);
  }

  async function handleSubmit() {
    if (submitDisabled) {
      return;
    }

    submitting = true;
    try {
      let succeeded = true;

      if (openAiDeviceAuthorization) {
        succeeded = await completeOpenAiDeviceCode();
      } else if (supportsOpenAiOAuth && openAiAuthMethod === "oauth") {
        succeeded = await connectOpenAiOAuth();
      } else if (item.connect.kind === "ai-api-key") {
        succeeded = didActionSucceed(
          await actions.onConnectAiProviderApiKey(item.providerId, apiKeyValue),
        );
      } else if (item.connect.kind === "translation-api-key") {
        succeeded = didActionSucceed(
          await actions.onConnectTranslationApiKey(providerId(), apiKeyValue),
        );
      } else if (item.connect.kind === "runtime") {
        succeeded = await runRuntimeAction();
      } else if (item.connect.kind === "local-server") {
        succeeded = await connectLocalServerProvider();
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
      <Button
        variant="ghost"
        size="icon-sm"
        type="button"
        aria-label={i18n.t("settings.provider.back")}
        onclick={onClose}
      >
        <ArrowLeft />
        <span class="sr-only">{i18n.t("settings.provider.back")}</span>
      </Button>
      <Button
        variant="ghost"
        size="icon-sm"
        type="button"
        aria-label={i18n.t("settings.provider.close")}
        onclick={onClose}
      >
        <X />
        <span class="sr-only">{i18n.t("settings.provider.close")}</span>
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

    {#if supportsOpenAiOAuth && openAiAuthMethod === "oauth"}
      <div class="provider-connect-oauth">
        {#if item.connect.hasOAuthCredential}
          <p class="provider-connect-note">
            {i18n.t("settings.provider.openAiConnected", {
              expiry: item.connect.oauthExpiresAt
                ? i18n.t("settings.provider.until", { date: item.connect.oauthExpiresAt })
                : "",
            })}
          </p>
        {/if}
        {#if openAiDeviceAuthorization}
          <div class="provider-connect-device">
            <p>{i18n.t("settings.provider.openAiDevice")}</p>
            <strong>{openAiDeviceAuthorization.userCode}</strong>
            <a href={openAiDeviceAuthorization.verificationUrl} target="_blank" rel="noreferrer">
              <ExternalLink />
              {i18n.t("settings.provider.openAiSignIn")}
            </a>
          </div>
        {/if}
        {#if openAiOAuthError}
          <p class="provider-connect-note">{openAiOAuthError}</p>
        {/if}
        <Button
          variant="ghost"
          type="button"
          onclick={() => {
            openAiAuthMethod = "api-key";
            openAiDeviceAuthorization = null;
            openAiOAuthError = "";
          }}
        >
          {i18n.t("settings.provider.useApiKey")}
        </Button>
      </div>
    {/if}

    {#if (item.connect.kind === "ai-api-key" && showApiKeyForm) || item.connect.kind === "translation-api-key"}
      {#if item.connect.credentialMasked}
        <p class="provider-connect-note">
          {i18n.t("settings.provider.storedKey", { key: item.connect.credentialMasked })}
        </p>
      {/if}
      <label class="provider-connect-field">
        <span>{item.label} API key</span>
        <Input
          type="password"
          value={apiKeyValue}
          placeholder={item.connect.hasCredential
            ? i18n.t("settings.provider.newKeyPlaceholder")
            : i18n.t("settings.provider.apiKey.title")}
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
    {:else if item.connect.kind === "local-server"}
      <div class="provider-connect-local-server">
        <div class="settings-status-header">
          <div class="min-w-0">
            <p class="settings-status-title">{i18n.t("settings.provider.localServer")}</p>
            <p class="settings-status-copy">
              {localServerEndpoint
                ? i18n.t("settings.provider.endpoint", { endpoint: localServerEndpoint })
                : item.label}
            </p>
          </div>
          <StatusBadge label={localServerStatusLabel} tone={localServerTone} />
        </div>
        <p>{localServerHelp}</p>
        {#if localServerPrompt}
          <p class="provider-connect-alert">{localServerPrompt}</p>
        {/if}
      </div>
    {:else if item.connect.kind === "runtime"}
      <div class="provider-connect-runtime">
        {#if runtimeLoad}
          <div class="settings-status-header">
            <div class="min-w-0">
              <p class="settings-status-title">{runtimeTitle}</p>
              <p class="settings-status-copy">{runtimeSubject}</p>
            </div>
            <StatusBadge
              label={getRuntimeStatusLabel(runtimeLoad.status, i18n)}
              tone={runtimeTone}
            />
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
      <Button variant="outline" type="button" onclick={onClose}>
        {i18n.t("settings.provider.cancel")}
      </Button>
      <Button type="button" disabled={submitDisabled} onclick={handleSubmit}>{primaryLabel}</Button>
    </div>
  </div>
</div>

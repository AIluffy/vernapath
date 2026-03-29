<script lang="ts">
  import { onMount } from "svelte";
  import appConfig from "~/app.config";
  import type { DashboardPageRoute } from "~/lib/browser/dashboard-page";
  import {
    COMMON_LANGUAGE_OPTIONS,
    MODE_PRESETS,
    WEBLLM_MODEL_PRESETS,
    applyModePreset,
    getAppSettingsSummary,
    initializeWebLlmProvider,
    refreshOllamaModels,
    saveAutoSwitchToDefaultLanguage,
    saveDefaultLanguage,
    saveNativeFirstEnabled,
    saveOllamaAutoDetectValue,
    saveOllamaBaseUrlAndPort,
    savePreferredOllamaModelValue,
    savePreferredWebllmModelValue,
    testOllamaConnection,
    warmupWebLlmProvider,
    retryWebLlmProvider,
    type AppSettingsSummary,
  } from "~/lib/shared/app-settings-summary";
  import AppShell from "../components/AppShell.svelte";
  import FormField from "../components/FormField.svelte";
  import ModeCard from "../components/ModeCard.svelte";
  import ProviderCard from "../components/ProviderCard.svelte";
  import SectionCard from "../components/SectionCard.svelte";
  import ToggleSwitch from "../components/ToggleSwitch.svelte";

  interface Props {
    navigate: (route: DashboardPageRoute) => void;
  }

  const steps = [
    { id: 1, label: "Choose your language" },
    { id: 2, label: "Choose your mode" },
    { id: 3, label: "Connect AI providers" },
    { id: 4, label: "Ready to Start" },
  ] as const;

  let { navigate }: Props = $props();
  let summary = $state<AppSettingsSummary | null>(null);
  let currentStep = $state(1);
  let busyAction = $state("");
  let notice = $state("");
  let ollamaBaseUrl = $state("");
  let ollamaPort = $state("");
  const ollamaProvider = $derived(summary?.providers.find((provider) => provider.id === "ollama") ?? null);
  const webllmProvider = $derived(summary?.providers.find((provider) => provider.id === "webllm") ?? null);

  function syncDrafts(nextSummary: AppSettingsSummary) {
    ollamaBaseUrl = nextSummary.ollama.baseUrl;
    ollamaPort = nextSummary.ollama.port;
  }

  async function loadSummary() {
    const nextSummary = await getAppSettingsSummary();
    summary = nextSummary;
    syncDrafts(nextSummary);
  }

  async function runAction(
    label: string,
    action: () => Promise<AppSettingsSummary>,
    successMessage?: string,
  ) {
    busyAction = label;
    notice = "";

    try {
      const nextSummary = await action();
      summary = nextSummary;
      syncDrafts(nextSummary);
      notice = successMessage ?? `${label} updated.`;
    } catch (error) {
      notice = error instanceof Error ? error.message : "Something went wrong.";
    } finally {
      busyAction = "";
    }
  }

  async function handleStartWithDashboard() {
    await runAction("Onboarding", () => getAppSettingsSummary(), "Setup summary refreshed.");
    navigate("dashboard");
  }

  async function handleContinueWithLiteMode() {
    await runAction("Lite Mode", () => applyModePreset("lite"), "Lite mode applied.");
    navigate("dashboard");
  }

  onMount(() => {
    void loadSummary();
  });
</script>

<AppShell
  activeRoute="onboarding"
  eyebrow="Dashboard page"
  title={appConfig.pageTitles.onboarding}
  copy="Four steps, one shell, and no hard dependency on advanced providers. You can finish setup quickly, keep Native First enabled, and come back later for deeper tuning."
  routeLabel="4-step setup"
  routeTone="accent"
  onNavigate={navigate}
>
  {#if !summary}
    <SectionCard
      eyebrow="Loading"
      title="Preparing onboarding workspace."
      copy="Reading your current settings, provider summaries, and runtime status."
      badgeLabel="Please wait"
      badgeTone="accent"
    />
  {:else}
    <div class="grid gap-4 xl:grid-cols-[1.15fr_0.85fr]">
      <div class="grid gap-4">
        <SectionCard
          eyebrow="Progress"
          title="Complete the essentials, keep the rest optional."
          copy="Each choice saves immediately. WebLLM remains an optional enhancement, and Lite mode is always available if you want to start now."
          badgeLabel={`${summary.onboarding.completion}% complete`}
          badgeTone="accent"
        >
          <div class="flex flex-wrap gap-2">
            {#each steps as step (step.id)}
              <button
                class={`step-pill ${currentStep === step.id ? "step-pill-active" : "step-pill-idle"}`}
                type="button"
                onclick={() => (currentStep = step.id)}
              >
                Step {step.id}: {step.label}
              </button>
            {/each}
          </div>
        </SectionCard>

        {#if currentStep === 1}
          <SectionCard
            eyebrow="Step 1"
            title="Choose your language"
            copy="Set the preferred target language, decide whether pages should auto-switch to it, and keep native-first behavior aligned with that preference."
            badgeLabel="Language policy"
            badgeTone="accent"
          >
            <div class="grid gap-5">
              <FormField
                label="Default language"
                hint="This becomes the extension's preferred target language across new pages."
              >
                <select
                  class="select-input"
                  value={summary.settings.defaultTargetLanguage}
                  onchange={(event) =>
                    runAction(
                      "Default language",
                      () => saveDefaultLanguage((event.currentTarget as HTMLSelectElement).value),
                      "Default language updated.",
                    )}
                >
                  {#each COMMON_LANGUAGE_OPTIONS as option (option.code)}
                    <option value={option.code}>{option.label}</option>
                  {/each}
                </select>
              </FormField>

              <div class="field-stack">
                <span class="field-label">Common languages</span>
                <div class="flex flex-wrap gap-2">
                  {#each COMMON_LANGUAGE_OPTIONS as option (option.code)}
                    <button
                      class={summary.settings.defaultTargetLanguage === option.code
                        ? "primary-button"
                        : "secondary-button"}
                      type="button"
                      onclick={() =>
                        runAction(
                          option.label,
                          () => saveDefaultLanguage(option.code),
                          `${option.label} selected as default language.`,
                        )}
                    >
                      {option.label}
                    </button>
                  {/each}
                </div>
              </div>

              <div class="grid gap-3">
                <div class="toggle-row">
                  <div>
                    <p class="text-sm font-semibold text-stone-900">
                      Auto switch to default language
                    </p>
                    <p class="toggle-copy">
                      When supported, entering a site should prefer your default target language automatically.
                    </p>
                  </div>
                  <ToggleSwitch
                    checked={summary.settings.autoSwitchToDefaultLanguage}
                    onToggle={(value) =>
                      runAction(
                        "Auto switch",
                        () => saveAutoSwitchToDefaultLanguage(value),
                        "Auto switch preference updated.",
                      )}
                  />
                </div>

                <div class="toggle-row">
                  <div>
                    <p class="text-sm font-semibold text-stone-900">Native First</p>
                    <p class="toggle-copy">
                      Keep the extension focused on site-native language controls before any fallback translation path.
                    </p>
                  </div>
                  <ToggleSwitch
                    checked={summary.settings.nativeFirst}
                    onToggle={(value) =>
                      runAction(
                        "Native First",
                        () => saveNativeFirstEnabled(value),
                        "Native First preference updated.",
                      )}
                  />
                </div>
              </div>

              <div class="flex flex-wrap gap-3">
                <button class="primary-button" type="button" onclick={() => (currentStep = 2)}>
                  Continue to mode
                </button>
                <button class="secondary-button" type="button" onclick={handleContinueWithLiteMode}>
                  Continue with Lite Mode
                </button>
              </div>
            </div>
          </SectionCard>
        {:else if currentStep === 2}
          <SectionCard
            eyebrow="Step 2"
            title="Choose your mode"
            copy="Pick the overall setup posture now. The preset updates startup behavior and fallback ordering, but you can still fine-tune everything later in Settings."
            badgeLabel={MODE_PRESETS[summary.settings.defaultMode].title}
            badgeTone="accent"
          >
            <div class="grid gap-4 md:grid-cols-3">
              {#each Object.values(MODE_PRESETS) as preset (preset.id)}
                <ModeCard
                  active={summary.settings.defaultMode === preset.id}
                  title={preset.title}
                  description={preset.description}
                  useCase={preset.useCase}
                  strategy={preset.strategy}
                  onSelect={() =>
                    runAction(
                      preset.title,
                      () => applyModePreset(preset.id),
                      `${preset.title} mode applied.`,
                    )}
                />
              {/each}
            </div>

            <div class="flex flex-wrap gap-3">
              <button class="secondary-button" type="button" onclick={() => (currentStep = 1)}>
                Back
              </button>
              <button class="primary-button" type="button" onclick={() => (currentStep = 3)}>
                Continue to providers
              </button>
            </div>
          </SectionCard>
        {:else if currentStep === 3}
          <SectionCard
            eyebrow="Step 3"
            title="Connect AI providers"
            copy="Ollama can improve local fallback quality, and WebLLM can add in-browser enhancement. Neither is required to finish onboarding."
            badgeLabel="Optional enhancements"
            badgeTone="accent"
          >
            <div class="grid gap-4 xl:grid-cols-2">
              {#if ollamaProvider}
                <ProviderCard
                  provider={ollamaProvider}
                  availability={summary.ollama.reachable ? "Reachable" : "Unavailable"}
                  role="Primary local server fallback"
                >
                  <div class="grid gap-4">
                    <div class="field-grid">
                      <FormField label="Base URL" hint="Host only. Port is controlled separately.">
                        <input class="text-input" bind:value={ollamaBaseUrl} />
                      </FormField>

                      <FormField label="Port" hint="Used only to build the stored Ollama endpoint URL.">
                        <input class="text-input" bind:value={ollamaPort} />
                      </FormField>
                    </div>

                    <div class="toggle-row">
                      <div>
                        <p class="text-sm font-semibold text-stone-900">Auto detect</p>
                        <p class="toggle-copy">
                          Keep the first detected model ready as the default when no preferred model is set.
                        </p>
                      </div>
                      <ToggleSwitch
                        checked={summary.settings.ollamaAutoDetect}
                        onToggle={(value) =>
                          runAction(
                            "Ollama auto detect",
                            () => saveOllamaAutoDetectValue(value),
                            "Ollama auto detect updated.",
                          )}
                      />
                    </div>

                    <div class="flex flex-wrap gap-3">
                      <button
                        class="secondary-button"
                        type="button"
                        onclick={() =>
                          runAction(
                            "Ollama endpoint",
                            () => saveOllamaBaseUrlAndPort(ollamaBaseUrl, ollamaPort),
                            "Ollama endpoint saved.",
                          )}
                      >
                        Save endpoint
                      </button>
                      <button
                        class="secondary-button"
                        type="button"
                        disabled={busyAction === "Ollama connection"}
                        onclick={() =>
                          runAction(
                            "Ollama connection",
                            () => testOllamaConnection(),
                            "Ollama connection check refreshed.",
                          )}
                      >
                        Test connection
                      </button>
                      <button
                        class="secondary-button"
                        type="button"
                        disabled={busyAction === "Ollama models"}
                        onclick={() =>
                          runAction(
                            "Ollama models",
                            () => refreshOllamaModels(),
                            "Ollama models refreshed.",
                          )}
                      >
                        Refresh models
                      </button>
                    </div>

                    <FormField
                      label="Default model"
                      hint={summary.ollama.modelOptions.length
                        ? "Choose the default local model used when Ollama is selected."
                        : "No model list detected yet. Save endpoint and refresh models first."}
                    >
                      <select
                        class="select-input"
                        disabled={!summary.ollama.modelOptions.length}
                        value={summary.ollama.selectedModel}
                        onchange={(event) =>
                          runAction(
                            "Ollama model",
                            () =>
                              savePreferredOllamaModelValue(
                                (event.currentTarget as HTMLSelectElement).value,
                              ),
                            "Preferred Ollama model updated.",
                          )}
                      >
                        <option value="">Select a model</option>
                        {#each summary.ollama.modelOptions as model (model)}
                          <option value={model}>{model}</option>
                        {/each}
                      </select>
                    </FormField>
                  </div>
                </ProviderCard>
              {/if}

              {#if webllmProvider}
                <ProviderCard
                  provider={webllmProvider}
                  availability={summary.runtime.browserTarget.supportsWebGpu
                    ? "Environment supports WebGPU"
                    : "Environment constrained"}
                  role="Optional in-browser enhancement"
                >
                  <div class="grid gap-4">
                    <div class="mini-card">
                      <p class="field-label">Environment support</p>
                      <p class="mt-2 text-sm leading-6 text-stone-600">
                        {summary.runtime.browserTarget.webllmConstraintNote}
                      </p>
                    </div>

                    <FormField
                      label="Recommended model tier"
                      hint="Pick a recommended WebLLM model preset. This does not block onboarding completion."
                    >
                      <div class="grid gap-2 md:grid-cols-3">
                        {#each WEBLLM_MODEL_PRESETS as preset (preset.id)}
                          <button
                            class={summary.settings.preferredWebllmModel === preset.model
                              ? "primary-button"
                              : "secondary-button"}
                            type="button"
                            onclick={() =>
                              runAction(
                                `WebLLM ${preset.label}`,
                                () => savePreferredWebllmModelValue(preset.model),
                                `${preset.label} WebLLM model selected.`,
                              )}
                          >
                            {preset.label}
                          </button>
                        {/each}
                      </div>
                    </FormField>

                    <div class="info-grid">
                      <div class="info-row">
                        <span>Runtime state</span>
                        <strong>{summary.runtime.webllmRuntimeState?.state ?? "uninitialized"}</strong>
                      </div>
                      <div class="info-row">
                        <span>Configured model</span>
                        <strong>{summary.settings.preferredWebllmModel}</strong>
                      </div>
                      <div class="info-row">
                        <span>Warmup</span>
                        <strong>{summary.runtime.webllmRuntimeState?.warmedUpAt ?? "Pending"}</strong>
                      </div>
                    </div>

                    <div class="flex flex-wrap gap-3">
                      <button
                        class="secondary-button"
                        type="button"
                        onclick={() =>
                          runAction(
                            "WebLLM initialize",
                            () => initializeWebLlmProvider(),
                            "WebLLM initialization triggered.",
                          )}
                      >
                        Initialize
                      </button>
                      <button
                        class="secondary-button"
                        type="button"
                        onclick={() =>
                          runAction(
                            "WebLLM warmup",
                            () => warmupWebLlmProvider(),
                            "WebLLM warmup triggered.",
                          )}
                      >
                        Warmup
                      </button>
                      <button
                        class="secondary-button"
                        type="button"
                        onclick={() =>
                          runAction(
                            "WebLLM retry",
                            () => retryWebLlmProvider(),
                            "WebLLM retry triggered.",
                          )}
                      >
                        Retry
                      </button>
                    </div>
                  </div>
                </ProviderCard>
              {/if}
            </div>

            <div class="mt-4 flex flex-wrap gap-3">
              <button class="secondary-button" type="button" onclick={() => (currentStep = 2)}>
                Back
              </button>
              <button class="primary-button" type="button" onclick={() => (currentStep = 4)}>
                Continue to summary
              </button>
              <button class="secondary-button" type="button" onclick={handleContinueWithLiteMode}>
                Continue with Lite Mode
              </button>
            </div>
          </SectionCard>
        {:else}
          <SectionCard
            eyebrow="Step 4"
            title="Ready to start"
            copy="Review the choices saved so far, then open the dashboard or jump into advanced settings for deeper runtime tuning."
            badgeLabel="Summary"
            badgeTone="success"
          >
            <div class="grid gap-4 md:grid-cols-2">
              <div class="info-grid">
                <div class="info-row">
                  <span>Default language</span>
                  <strong>{summary.settings.defaultTargetLanguage}</strong>
                </div>
                <div class="info-row">
                  <span>Current mode</span>
                  <strong>{MODE_PRESETS[summary.settings.defaultMode].title}</strong>
                </div>
                <div class="info-row">
                  <span>Native First</span>
                  <strong>{summary.settings.nativeFirst ? "Enabled" : "Disabled"}</strong>
                </div>
              </div>

              <div class="info-grid">
                <div class="info-row">
                  <span>Connected providers</span>
                  <strong>{summary.onboarding.connectedProviders.join(", ") || "None yet"}</strong>
                </div>
                <div class="info-row">
                  <span>Ollama</span>
                  <strong>{summary.ollama.reachable ? "Connected" : "Not connected"}</strong>
                </div>
                <div class="info-row">
                  <span>WebLLM</span>
                  <strong>{summary.runtime.webllmRuntimeState?.state ?? "Optional"}</strong>
                </div>
              </div>
            </div>

            <div class="mt-5 flex flex-wrap gap-3">
              <button class="primary-button" type="button" onclick={handleStartWithDashboard}>
                Start with Dashboard
              </button>
              <button class="secondary-button" type="button" onclick={handleContinueWithLiteMode}>
                Continue with Lite Mode
              </button>
              <button class="secondary-button" type="button" onclick={() => navigate("settings")}>
                Open advanced settings
              </button>
            </div>
          </SectionCard>
        {/if}
      </div>

      <div class="grid gap-4">
        <SectionCard
          eyebrow="Live summary"
          title="Your current setup updates as you move."
          copy="Onboarding writes directly into persistent settings, so the summary here matches what the Settings page and Dashboard will see next."
          badgeLabel={MODE_PRESETS[summary.settings.defaultMode].title}
          badgeTone="success"
        >
          <div class="grid gap-3">
            <div class="info-grid">
              <div class="info-row">
                <span>Target language</span>
                <strong>{summary.settings.defaultTargetLanguage}</strong>
              </div>
              <div class="info-row">
                <span>Auto switch</span>
                <strong>{summary.settings.autoSwitchToDefaultLanguage ? "On" : "Off"}</strong>
              </div>
              <div class="info-row">
                <span>Native First</span>
                <strong>{summary.settings.nativeFirst ? "On" : "Off"}</strong>
              </div>
            </div>

            <div class="info-grid">
              <div class="info-row">
                <span>Connected providers</span>
                <strong>{summary.onboarding.connectedProviders.length}</strong>
              </div>
              <div class="info-row">
                <span>Browser built-in AI</span>
                <strong>{summary.runtime.browserTarget.supportsBuiltInAi ? "Supported" : "Unavailable"}</strong>
              </div>
              <div class="info-row">
                <span>WebLLM optional</span>
                <strong>{summary.onboarding.webllmOptional ? "Yes" : "No"}</strong>
              </div>
            </div>

            {#if notice}
              <div class="mini-card">
                <p class="field-label">Latest update</p>
                <p class="mt-2 text-sm leading-6 text-stone-600">{notice}</p>
              </div>
            {/if}
          </div>
        </SectionCard>
      </div>
    </div>
  {/if}
</AppShell>

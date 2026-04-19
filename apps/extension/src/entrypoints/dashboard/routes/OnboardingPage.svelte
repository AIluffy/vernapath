<script lang="ts">
  import { onMount } from "svelte";
  import { fly, scale } from "svelte/transition";
  import appConfig from "~/app.config";
  import LanguageSelector from "../components/controls/LanguageSelector.svelte";
  import SearchableSelect from "../components/controls/SearchableSelect.svelte";
  import Badge from "../components/onboarding/Badge.svelte";
  import IconGlyph from "../components/onboarding/IconGlyph.svelte";
  import OnboardShell from "../components/onboarding/OnboardShell.svelte";
  import PrimaryButton from "../components/onboarding/PrimaryButton.svelte";
  import RadioGroup from "../components/onboarding/RadioGroup.svelte";
  import SecondaryButton from "../components/onboarding/SecondaryButton.svelte";
  import SettingsFieldGroup from "../components/onboarding/SettingsFieldGroup.svelte";
  import SoftAlert from "../components/onboarding/SoftAlert.svelte";
  import StatusRowCard from "../components/onboarding/StatusRowCard.svelte";
  import StrategyOptionCard from "../components/onboarding/StrategyOptionCard.svelte";
  import SummaryCard from "../components/onboarding/SummaryCard.svelte";
  import Toggle from "../components/onboarding/Toggle.svelte";
  import type { DashboardPageRoute } from "~/lib/platform/browser/dashboard-page";
  import {
    COMMON_LANGUAGE_OPTIONS,
    applyOnboardingDraft,
    getAppSettingsSummary,
    refreshOllamaModels,
    type AppSettingsSummary,
  } from "../lib/app-settings-summary";
  import {
    ENVIRONMENT_CHECK_SAMPLES,
    ONBOARDING_STEPS,
    PAGE_BEHAVIOR_OPTIONS,
    TRANSLATION_STRATEGIES,
    getStrategyIdFromSettings,
    getStrategyOption,
    type EnvironmentCheckStatus,
    type OnboardingStrategyId,
  } from "../lib/onboarding";
  import type { DefaultPageBehavior } from "~/lib/platform/storage/settings";

  interface Props {
    navigate: (route: DashboardPageRoute) => void;
  }

  interface OnboardingDraft {
    strategyId: OnboardingStrategyId;
    defaultTargetLanguage: string;
    sourceLanguageMode: "auto" | "manual";
    sourceLanguage: string;
    defaultPageBehavior: DefaultPageBehavior;
    showFloatingSwitcher: boolean;
    translationCacheEnabled: boolean;
    ollamaBaseUrl: string;
    ollamaPort: string;
    preferredOllamaModel: string;
    maxCacheEntries: number;
    maxRetry: number;
  }

  interface EnvironmentCheckRow {
    id: string;
    icon: (typeof ENVIRONMENT_CHECK_SAMPLES)[number]["icon"];
    title: string;
    description: string;
    detail: string;
    status: EnvironmentCheckStatus;
    actionLabel?: string;
    onAction?: () => void;
  }

  const TEST_SITE_URL = "https://starlight.astro.build/";
  const welcomeBenefits = [
    "Native language version first",
    "Local AI translation fallback",
    "Page-level language switcher",
  ];
  const welcomeFlowItems = [
    "Detect the page's native language options",
    "Prefer the site's own language version when available",
    "Fall back to local AI only when the site cannot switch natively",
  ];
  const stepContent = {
    1: {
      eyebrow: "Welcome",
      title: "Give any website a switchable multilingual version",
      description:
        "Use the site's native language version when available, and fall back to local AI translation when it isn't.",
    },
    2: {
      eyebrow: "Environment Check",
      title: "Check what this browser can support right now",
      description:
        "We only surface the essentials on first run. The extension inspects local capability and recommends the best route automatically.",
    },
    3: {
      eyebrow: "Translation Strategy",
      title: "Choose the default routing strategy",
      description:
        "Start with a productized default now. You can tune provider order, diagnostics, and model behavior later in Settings.",
    },
    4: {
      eyebrow: "Default Language & Behavior",
      title: "Set the minimum preferences for first run",
      description:
        "These defaults shape how new pages behave. Advanced local runtime settings stay hidden until you need them.",
    },
    5: {
      eyebrow: "Completion",
      title: "Your multilingual workflow is ready",
      description:
        "The extension now has a default language policy, a routing strategy, and a lightweight local fallback plan.",
    },
  } as const;
  const sourceModeOptions = [
    {
      value: "auto",
      label: "Auto-detect",
      description: "Detect the source language from each page automatically.",
      badgeLabel: "Recommended",
    },
    {
      value: "manual",
      label: "Manual",
      description: "Lock the source language when you know your browsing context is stable.",
    },
  ] as const;

  let { navigate }: Props = $props();
  let summary = $state<AppSettingsSummary | null>(null);
  let currentStep = $state(1);
  let draft = $state<OnboardingDraft>({
    strategyId: "smart-routing",
    defaultTargetLanguage: "en",
    sourceLanguageMode: "auto",
    sourceLanguage: "auto",
    defaultPageBehavior: "unavailable-only",
    showFloatingSwitcher: true,
    translationCacheEnabled: true,
    ollamaBaseUrl: "http://127.0.0.1",
    ollamaPort: "11434",
    preferredOllamaModel: "",
    maxCacheEntries: 200,
    maxRetry: 2,
  });
  let draftHydrated = $state(false);
  let isSaving = $state(false);
  let notice = $state("");
  let noticeTone = $state<"success" | "error">("success");
  let advancedOpen = $state(false);
  let revealedChecks = $state(0);
  let hasAnimatedEnvironmentChecks = $state(false);

  const activeStepCopy = $derived(stepContent[currentStep as keyof typeof stepContent]);
  const recommendedStrategyId = $derived(summary ? getRecommendedStrategy(summary) : "smart-routing");
  const environmentChecks = $derived(summary ? buildEnvironmentChecks(summary) : []);
  const visibleEnvironmentChecks = $derived(
    hasAnimatedEnvironmentChecks ? environmentChecks : environmentChecks.slice(0, revealedChecks),
  );
  const recommendedStrategy = $derived(getStrategyOption(recommendedStrategyId));
  const completionSummary = $derived(
    summary
      ? [
          { label: "Default target language", value: getLanguageLabel(summary.settings.defaultTargetLanguage) },
          { label: "Translation strategy", value: getStrategyOption(draft.strategyId).name },
          {
            label: "Switcher",
            value: summary.settings.showFloatingSwitcher ? "Enabled" : "Disabled",
          },
          {
            label: "Cache",
            value: summary.settings.translationCacheEnabled ? "Enabled" : "Disabled",
          },
          {
            label: "Ollama",
            value: summary.ollama.reachable ? "Connected" : "Not configured",
          },
        ]
      : [],
  );

  function getLanguageLabel(code: string): string {
    return COMMON_LANGUAGE_OPTIONS.find((option) => option.code === code)?.label ?? code;
  }

  function createDraftFromSummary(nextSummary: AppSettingsSummary): OnboardingDraft {
    return {
      strategyId: getStrategyIdFromSettings(nextSummary.settings),
      defaultTargetLanguage: nextSummary.settings.defaultTargetLanguage,
      sourceLanguageMode: nextSummary.settings.sourceLanguage === "auto" ? "auto" : "manual",
      sourceLanguage:
        nextSummary.settings.sourceLanguage === "auto"
          ? COMMON_LANGUAGE_OPTIONS[0]?.code ?? "en"
          : nextSummary.settings.sourceLanguage,
      defaultPageBehavior: nextSummary.settings.defaultPageBehavior,
      showFloatingSwitcher: nextSummary.settings.showFloatingSwitcher,
      translationCacheEnabled: nextSummary.settings.translationCacheEnabled,
      ollamaBaseUrl: nextSummary.ollama.baseUrl,
      ollamaPort: nextSummary.ollama.port,
      preferredOllamaModel:
        nextSummary.settings.preferredOllamaModel ||
        nextSummary.ollama.selectedModel ||
        nextSummary.ollama.detectedModel ||
        "",
      maxCacheEntries: nextSummary.settings.maxCacheEntries,
      maxRetry: nextSummary.settings.maxRetry,
    };
  }

  function createRecommendedDraft(nextSummary: AppSettingsSummary): OnboardingDraft {
    const recommended = createDraftFromSummary(nextSummary);
    recommended.strategyId = getRecommendedStrategy(nextSummary);
    recommended.defaultPageBehavior = "unavailable-only";
    recommended.sourceLanguageMode = "auto";
    recommended.sourceLanguage = COMMON_LANGUAGE_OPTIONS[0]?.code ?? "en";
    recommended.showFloatingSwitcher = true;
    recommended.translationCacheEnabled = true;
    return recommended;
  }

  function getRecommendedStrategy(nextSummary: AppSettingsSummary): OnboardingStrategyId {
    if (nextSummary.ollama.reachable && nextSummary.runtime.browserTarget.supportsWebGpu) {
      return "smart-routing";
    }

    if (nextSummary.ollama.reachable) {
      return "local-quality";
    }

    if (nextSummary.runtime.browserTarget.supportsWebGpu) {
      return "local-lightweight";
    }

    return "fast-compatibility";
  }

  function handleReviewSettings() {
    navigate("settings");
  }

  function buildEnvironmentChecks(nextSummary: AppSettingsSummary): EnvironmentCheckRow[] {
    const wasmAvailable = typeof WebAssembly !== "undefined";
    const permissionSummary = nextSummary.runtime.permissionSummary;
    const storageEntries = nextSummary.runtime.cacheSummary.translation.entries;
    const localModelDetail = nextSummary.ollama.modelOptions.length
      ? `${nextSummary.ollama.modelOptions.length} Ollama model${nextSummary.ollama.modelOptions.length === 1 ? "" : "s"} detected locally.`
      : nextSummary.runtime.webllmRuntimeState?.state === "ready"
        ? `WebLLM is ready with ${nextSummary.settings.preferredWebllmModel}.`
        : nextSummary.settings.preferredWebllmModel
          ? `WebLLM is configured for ${nextSummary.settings.preferredWebllmModel}, but it is not warmed up yet.`
          : "No local model detected yet. You can continue and add one later.";

    return [
      {
        id: "permissions",
        icon: "shield",
        title: ENVIRONMENT_CHECK_SAMPLES[0].title,
        description: ENVIRONMENT_CHECK_SAMPLES[0].description,
        detail:
          permissionSummary.blockedReason ??
          "Storage, scripting, tabs, and host access are available for the current page context.",
        status: permissionSummary.blockedReason ? "error" : "success",
        actionLabel: permissionSummary.blockedReason ? "Review" : undefined,
        onAction: permissionSummary.blockedReason ? handleReviewSettings : undefined,
      },
      {
        id: "wasm",
        icon: "chip",
        title: ENVIRONMENT_CHECK_SAMPLES[1].title,
        description: ENVIRONMENT_CHECK_SAMPLES[1].description,
        detail: wasmAvailable
          ? "WebAssembly is available in this browser profile."
          : "This browser profile cannot use the lightweight local translation runtime.",
        status: wasmAvailable ? "success" : "warning",
      },
      {
        id: "webgpu",
        icon: "spark",
        title: ENVIRONMENT_CHECK_SAMPLES[2].title,
        description: ENVIRONMENT_CHECK_SAMPLES[2].description,
        detail: nextSummary.runtime.browserTarget.webllmConstraintNote,
        status: nextSummary.runtime.browserTarget.supportsWebGpu ? "success" : "warning",
      },
      {
        id: "ollama",
        icon: "server",
        title: ENVIRONMENT_CHECK_SAMPLES[3].title,
        description: ENVIRONMENT_CHECK_SAMPLES[3].description,
        detail: nextSummary.ollama.message,
        status: nextSummary.ollama.reachable ? "success" : "optional",
        actionLabel: "Retry",
        onAction: handleRefreshEnvironment,
      },
      {
        id: "models",
        icon: "cube",
        title: ENVIRONMENT_CHECK_SAMPLES[4].title,
        description: ENVIRONMENT_CHECK_SAMPLES[4].description,
        detail: localModelDetail,
        status:
          nextSummary.ollama.modelOptions.length > 0 ||
          nextSummary.runtime.webllmRuntimeState?.state === "ready"
            ? "success"
            : nextSummary.settings.preferredWebllmModel
              ? "warning"
              : "optional",
        actionLabel: nextSummary.ollama.reachable ? "Refresh" : undefined,
        onAction: nextSummary.ollama.reachable ? handleRefreshEnvironment : undefined,
      },
      {
        id: "cache",
        icon: "database",
        title: ENVIRONMENT_CHECK_SAMPLES[5].title,
        description: ENVIRONMENT_CHECK_SAMPLES[5].description,
        detail: permissionSummary.hasStorage
          ? `${storageEntries} translation cache entr${storageEntries === 1 ? "y" : "ies"} currently available for reuse.`
          : "Storage permission is unavailable, so cache-backed reuse is currently blocked.",
        status: permissionSummary.hasStorage ? "success" : "error",
      },
    ];
  }

  async function loadSummary(forceDraftRefresh = false) {
    const nextSummary = await getAppSettingsSummary();
    summary = nextSummary;

    if (!draftHydrated || forceDraftRefresh) {
      draft = createDraftFromSummary(nextSummary);
      draftHydrated = true;
    }
  }

  function setNotice(message: string, tone: "success" | "error" = "success") {
    notice = message;
    noticeTone = tone;
  }

  async function saveDraft(nextStep = 5, successMessage = "Setup updated.") {
    isSaving = true;
    notice = "";

    try {
      const nextSummary = await applyOnboardingDraft({
        strategyId: draft.strategyId,
        defaultTargetLanguage: draft.defaultTargetLanguage,
        sourceLanguage:
          draft.sourceLanguageMode === "auto" ? "auto" : draft.sourceLanguage || "en",
        defaultPageBehavior: draft.defaultPageBehavior,
        showFloatingSwitcher: draft.showFloatingSwitcher,
        translationCacheEnabled: draft.translationCacheEnabled,
        ollamaBaseUrl: draft.ollamaBaseUrl,
        ollamaPort: draft.ollamaPort,
        preferredOllamaModel: draft.preferredOllamaModel,
        maxCacheEntries: draft.maxCacheEntries,
        maxRetry: draft.maxRetry,
      });

      summary = nextSummary;
      draft = createDraftFromSummary(nextSummary);
      currentStep = nextStep;
      setNotice(successMessage, "success");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Unable to save setup.", "error");
    } finally {
      isSaving = false;
    }
  }

  async function handleUseDefaults() {
    if (!summary) {
      return;
    }

    draft = createRecommendedDraft(summary);
    await saveDraft(5, "Default setup applied. You can fine-tune it later in Settings.");
  }

  async function handleRefreshEnvironment() {
    try {
      await refreshOllamaModels();
      await loadSummary();
      setNotice("Environment check refreshed.", "success");
    } catch (error) {
      setNotice(
        error instanceof Error ? error.message : "Unable to refresh environment checks.",
        "error",
      );
    }
  }

  async function handleTestWebsite() {
    await browser.tabs.create({
      active: true,
      url: TEST_SITE_URL,
    });
  }

  function goToPreviousStep() {
    currentStep = Math.max(1, currentStep - 1);
  }

  function goToNextStep() {
    currentStep = Math.min(5, currentStep + 1);
  }

  $effect(() => {
    if (!summary || currentStep !== 2) {
      return;
    }

    const total = environmentChecks.length;
    if (hasAnimatedEnvironmentChecks || total === 0) {
      revealedChecks = total;
      return;
    }

    revealedChecks = 0;
    const interval = window.setInterval(() => {
      const nextCount = Math.min(total, revealedChecks + 1);
      revealedChecks = nextCount;
      if (nextCount >= total) {
        hasAnimatedEnvironmentChecks = true;
        window.clearInterval(interval);
      }
    }, 110);

    return () => {
      window.clearInterval(interval);
    };
  });

  onMount(() => {
    void loadSummary(true);
  });
</script>

<OnboardShell
  appName={appConfig.shortName}
  eyebrow={activeStepCopy.eyebrow}
  title={activeStepCopy.title}
  description={activeStepCopy.description}
  steps={ONBOARDING_STEPS}
  {currentStep}
  onHelp={() => navigate("settings")}
  onSkip={() => navigate("dashboard")}
>
  {#if notice}
    <div class="mb-3">
      <SoftAlert
        tone={noticeTone === "success" ? "success" : "error"}
        title={noticeTone === "success" ? "Setup updated" : "Something needs attention"}
        copy={notice}
      />
    </div>
  {/if}

  {#if !summary}
    <SoftAlert
      tone="accent"
      title="Preparing the onboarding workspace"
      copy="Loading capability checks, provider summaries, local model details, and your saved defaults."
    />
  {:else}
    {#key currentStep}
      <div in:fly={{ y: 16, duration: 220 }}>
        {#if currentStep === 1}
          <div class="grid gap-3 lg:grid-cols-[1.1fr_0.9fr]">
            <section class="rounded-3xl bg-muted/35 p-4 md:p-5">
              <div class="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                Included in setup
              </div>
              <div class="mt-3 flex flex-wrap gap-2">
                {#each welcomeBenefits as benefit (benefit)}
                  <span class="inline-flex items-center rounded-full bg-background px-3 py-1.5 text-sm text-foreground shadow-sm ring-1 ring-border/60">
                    {benefit}
                  </span>
                {/each}
              </div>

              <div class="mt-4 rounded-2xl bg-background/80 p-4 ring-1 ring-border/50">
                <div class="text-sm font-semibold text-foreground">Why this stays compact</div>
                <p class="mt-2 text-sm leading-6 text-muted-foreground">
                  The goal is a usable default in minutes, without exposing runtime tuning until you actually need it.
                </p>
              </div>
            </section>

            <div class="space-y-3">
              <section class="rounded-3xl bg-muted/35 p-4 md:p-5">
                <div class="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                  What happens
                </div>
                <div class="mt-3 space-y-2.5">
                  {#each welcomeFlowItems as item, index (item)}
                    <div class="flex gap-3 rounded-2xl bg-background/80 px-3 py-3 ring-1 ring-border/50">
                      <div class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-muted text-[11px] font-semibold text-foreground">
                        {index + 1}
                      </div>
                      <p class="text-sm leading-5 text-foreground">{item}</p>
                    </div>
                  {/each}
                </div>
              </section>

              <SoftAlert
                tone="accent"
                title="Estimated time: about two minutes"
                copy="Confirm capability, choose a routing strategy, and save the defaults that shape first run."
              />
            </div>
          </div>
        {:else if currentStep === 2}
          <div class="space-y-3">
            {#each visibleEnvironmentChecks as check (check.id)}
              <StatusRowCard
                icon={check.icon}
                title={check.title}
                description={check.description}
                detail={check.detail}
                status={check.status}
                actionLabel={check.actionLabel}
                onAction={check.onAction}
              />
            {/each}

            <SoftAlert
              tone="accent"
              title={`Recommended: ${recommendedStrategy.name}`}
              copy={recommendedStrategy.description}
            >
              <div class="text-sm leading-5 text-muted-foreground">
                Default chain: {recommendedStrategy.chain}
              </div>
            </SoftAlert>
          </div>
        {:else if currentStep === 3}
          <div class="grid gap-3 md:grid-cols-2">
            {#each TRANSLATION_STRATEGIES as option (option.id)}
              <StrategyOptionCard
                {option}
                selected={draft.strategyId === option.id}
                onSelect={() => {
                  draft.strategyId = option.id;
                }}
              />
            {/each}
          </div>
        {:else if currentStep === 4}
          <div class="space-y-3">
            <SettingsFieldGroup
              title="Language defaults"
              description="Set your default target language and decide whether the source language should be detected automatically."
            >
              <div class="grid gap-3 md:grid-cols-2">
                <div>
                  <label
                    class="mb-2 block text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground"
                    for="default-target-language"
                  >
                    Default target language
                  </label>
                  <LanguageSelector
                    id="default-target-language"
                    bind:value={draft.defaultTargetLanguage}
                    options={COMMON_LANGUAGE_OPTIONS}
                    placeholder="Choose a target language"
                  />
                </div>

                <div>
                  <label
                    class="mb-2 block text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground"
                    for="manual-source-language"
                  >
                    Source language mode
                  </label>
                  <RadioGroup
                    name="source-language-mode"
                    value={draft.sourceLanguageMode}
                    options={[...sourceModeOptions]}
                    columns={1}
                    onChange={(value) => {
                      draft.sourceLanguageMode = value as "auto" | "manual";
                    }}
                  />
                </div>
              </div>

              {#if draft.sourceLanguageMode === "manual"}
                <div class="mt-3 max-w-sm">
                  <label
                    class="mb-2 block text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground"
                    for="manual-source-language"
                  >
                    Manual source language
                  </label>
                  <LanguageSelector
                    id="manual-source-language"
                    bind:value={draft.sourceLanguage}
                    options={COMMON_LANGUAGE_OPTIONS}
                    placeholder="Choose a source language"
                  />
                </div>
              {/if}
            </SettingsFieldGroup>

            <SettingsFieldGroup
              title="Page behavior"
              description="Choose how assertively the extension should switch or translate pages by default."
            >
              <RadioGroup
                name="default-page-behavior"
                value={draft.defaultPageBehavior}
                options={[...PAGE_BEHAVIOR_OPTIONS]}
                columns={1}
                onChange={(value) => {
                  draft.defaultPageBehavior = value as DefaultPageBehavior;
                }}
              />
            </SettingsFieldGroup>

            <SettingsFieldGroup
              title="Experience controls"
              description="These are the two first-run toggles most people care about."
            >
              <div class="grid gap-3 md:grid-cols-2">
                <div class="rounded-2xl bg-muted/35 p-4 ring-1 ring-border/50">
                  <div class="flex items-start justify-between gap-4">
                    <div>
                      <div class="text-sm font-semibold text-foreground">
                        Show floating page language switcher
                      </div>
                      <p class="mt-1 text-sm leading-5 text-muted-foreground">
                        Keep a lightweight launcher on supported pages for quick language changes.
                      </p>
                    </div>
                    <Toggle
                      checked={draft.showFloatingSwitcher}
                      ariaLabel="Toggle floating page language switcher"
                      onToggle={(value) => {
                        draft.showFloatingSwitcher = value;
                      }}
                    />
                  </div>
                </div>

                <div class="rounded-2xl bg-muted/35 p-4 ring-1 ring-border/50">
                  <div class="flex items-start justify-between gap-4">
                    <div>
                      <div class="text-sm font-semibold text-foreground">
                        Enable translation cache
                      </div>
                      <p class="mt-1 text-sm leading-5 text-muted-foreground">
                        Reuse previous work across pages and sessions to reduce repeated translation cost.
                      </p>
                    </div>
                    <Toggle
                      checked={draft.translationCacheEnabled}
                      ariaLabel="Toggle translation cache"
                      onToggle={(value) => {
                        draft.translationCacheEnabled = value;
                      }}
                    />
                  </div>
                </div>
              </div>
            </SettingsFieldGroup>

            <section class="rounded-3xl bg-muted/30 p-4 ring-1 ring-border/50">
              <button
                class="flex w-full items-center justify-between gap-3 text-left"
                type="button"
                onclick={() => {
                  advancedOpen = !advancedOpen;
                }}
              >
                <div>
                  <div class="text-base font-semibold text-foreground">
                    Advanced settings
                  </div>
                  <p class="mt-1.5 text-sm leading-5 text-muted-foreground">
                    Keep this collapsed on first run. Expand only if you want to tune your local endpoint, model, or cache limits now.
                  </p>
                </div>
                <Badge label={advancedOpen ? "Expanded" : "Collapsed"} tone="neutral" />
              </button>

              {#if advancedOpen}
                <div class="mt-4 grid gap-3 md:grid-cols-2">
                  <div>
                    <label
                      class="mb-2 block text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground"
                      for="ollama-base-url"
                    >
                      Ollama endpoint
                    </label>
                    <input
                      id="ollama-base-url"
                      class="w-full rounded-xl border border-border/70 bg-background px-3 py-2.5 text-sm text-foreground outline-none transition focus:border-primary/30"
                      type="text"
                      bind:value={draft.ollamaBaseUrl}
                    />
                  </div>

                  <div>
                    <label
                      class="mb-2 block text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground"
                      for="ollama-port"
                    >
                      Port
                    </label>
                    <input
                      id="ollama-port"
                      class="w-full rounded-xl border border-border/70 bg-background px-3 py-2.5 text-sm text-foreground outline-none transition focus:border-primary/30"
                      type="text"
                      bind:value={draft.ollamaPort}
                    />
                  </div>

                  <div>
                  <label
                    class="mb-2 block text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground"
                    for="ollama-model"
                  >
                    Model selection
                  </label>
                  <SearchableSelect
                    id="ollama-model"
                    bind:value={draft.preferredOllamaModel}
                    options={[
                      { value: "", label: "Auto detect", keywords: ["default"] },
                      ...summary.ollama.modelOptions.map((model) => ({
                        value: model,
                        label: model,
                        keywords: [model.toLowerCase()],
                      })),
                    ]}
                    placeholder="Choose an Ollama model"
                    searchPlaceholder="Search models"
                    triggerClass="w-full border-border/70 bg-background text-foreground"
                    contentClass="w-[min(24rem,calc(100vw-2rem))]"
                  />
                  </div>

                  <div>
                    <label
                      class="mb-2 block text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground"
                      for="cache-size"
                    >
                      Cache size
                    </label>
                    <input
                      id="cache-size"
                      class="w-full rounded-xl border border-border/70 bg-background px-3 py-2.5 text-sm text-foreground outline-none transition focus:border-primary/30"
                      type="number"
                      min="0"
                      bind:value={draft.maxCacheEntries}
                    />
                  </div>

                  <div class="md:col-span-2">
                    <label
                      class="mb-2 block text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground"
                      for="retry-behavior"
                    >
                      Retry behavior
                    </label>
                    <input
                      id="retry-behavior"
                      class="w-full rounded-xl border border-border/70 bg-background px-3 py-2.5 text-sm text-foreground outline-none transition focus:border-primary/30"
                      type="number"
                      min="0"
                      max="10"
                      bind:value={draft.maxRetry}
                    />
                  </div>
                </div>
              {/if}
            </section>
          </div>
        {:else}
          <div class="grid gap-3 lg:grid-cols-[1.05fr_0.95fr]">
            <div class="flex justify-center">
              <div
                class="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 shadow-[0_22px_50px_-34px_rgba(22,163,74,0.35)]"
                in:scale={{ duration: 240, start: 0.92 }}
              >
                <IconGlyph name="check" className="h-7 w-7" />
              </div>
            </div>

            <div class="space-y-3">
              <SummaryCard
                title="Current configuration"
                copy="This is the setup that will shape first run. Everything here can be adjusted later in Settings."
                items={completionSummary}
              />

              <div class="rounded-3xl bg-muted/35 p-4 ring-1 ring-border/50">
                <div class="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                  Next best move
                </div>
                <p class="mt-2 text-sm leading-6 text-muted-foreground">
                  Enter the dashboard to inspect the current tab, or open a real site to verify native switching and translation fallback.
                </p>
              </div>
            </div>
          </div>
        {/if}
      </div>
    {/key}
  {/if}

  {#snippet footer()}
    {#if summary}
      {#if currentStep === 1}
        <div class="text-sm text-slate-500">Step 1 of 5</div>
        <div class="flex flex-wrap gap-3">
          <SecondaryButton onclick={handleUseDefaults}>
            Use default settings
          </SecondaryButton>
          <PrimaryButton onclick={() => (currentStep = 2)}>
            Start setup
          </PrimaryButton>
        </div>
      {:else if currentStep === 2 || currentStep === 3}
        <div class="text-sm text-slate-500">Step {currentStep} of 5</div>
        <div class="flex flex-wrap gap-3">
          <SecondaryButton onclick={goToPreviousStep}>
            Back
          </SecondaryButton>
          <PrimaryButton onclick={goToNextStep}>
            Next
          </PrimaryButton>
        </div>
      {:else if currentStep === 4}
        <div class="text-sm text-slate-500">Step 4 of 5</div>
        <div class="flex flex-wrap gap-3">
          <SecondaryButton onclick={goToPreviousStep}>
            Back
          </SecondaryButton>
          <PrimaryButton disabled={isSaving} onclick={() => void saveDraft(5, "Setup complete. Enter the dashboard or test a site next.")}>
            {isSaving ? "Finishing..." : "Complete setup"}
          </PrimaryButton>
        </div>
      {:else}
        <button
          class="text-sm font-semibold text-slate-500 transition hover:text-slate-700"
          type="button"
          onclick={() => navigate("settings")}
        >
          Open Settings
        </button>
        <div class="flex flex-wrap gap-3">
          <SecondaryButton onclick={() => void handleTestWebsite()}>
            Test a website
          </SecondaryButton>
          <PrimaryButton onclick={() => navigate("dashboard")}>
            Enter Dashboard
          </PrimaryButton>
        </div>
      {/if}
    {/if}
  {/snippet}
</OnboardShell>

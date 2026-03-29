import type { DefaultMode, DefaultPageBehavior, ExtensionSettings } from "~/lib/storage/settings";
import type { TranslationProviderId } from "~/lib/translation/providers/base";

export const ONBOARDING_STEPS = [
  { id: 1, label: "Welcome" },
  { id: 2, label: "Environment Check" },
  { id: 3, label: "Translation Strategy" },
  { id: 4, label: "Default Language & Behavior" },
  { id: 5, label: "Completion" },
] as const;

export type OnboardingStep = (typeof ONBOARDING_STEPS)[number];
export type EnvironmentCheckStatus = "success" | "warning" | "error" | "optional";
export type OnboardingStrategyId =
  | "smart-routing"
  | "local-quality"
  | "local-lightweight"
  | "fast-compatibility";

export interface EnvironmentCheckSample {
  id: string;
  icon: "shield" | "chip" | "spark" | "server" | "cube" | "database";
  title: string;
  description: string;
}

export interface TranslationStrategyOption {
  id: OnboardingStrategyId;
  icon: "routing" | "quality" | "feather" | "bolt";
  name: string;
  description: string;
  chain: string;
  label?: string;
  mode: DefaultMode;
  settingsPatch: Partial<ExtensionSettings> & {
    providerPriorityOrder: TranslationProviderId[];
    preferredFallbackProvider: TranslationProviderId;
    defaultFallbackProvider: TranslationProviderId;
  };
}

export const ENVIRONMENT_CHECK_SAMPLES: EnvironmentCheckSample[] = [
  {
    id: "permissions",
    icon: "shield",
    title: "Extension permissions",
    description: "Checks page access, scripting, and storage needed for switching and caching.",
  },
  {
    id: "wasm",
    icon: "chip",
    title: "WASM availability",
    description: "Enables lightweight local translation and compatibility fallbacks.",
  },
  {
    id: "webgpu",
    icon: "spark",
    title: "WebGPU availability",
    description: "Used for accelerated in-browser inference with WebLLM when supported.",
  },
  {
    id: "ollama",
    icon: "server",
    title: "Ollama connectivity",
    description: "Verifies whether a local Ollama server is reachable for higher-quality fallback.",
  },
  {
    id: "models",
    icon: "cube",
    title: "Local model availability",
    description: "Looks for a usable local model across Ollama and the current WebLLM preference.",
  },
  {
    id: "cache",
    icon: "database",
    title: "Local storage & cache",
    description: "Confirms the extension can store preferences and reuse translation work.",
  },
] as const;

export const TRANSLATION_STRATEGIES: TranslationStrategyOption[] = [
  {
    id: "smart-routing",
    icon: "routing",
    name: "Smart Routing",
    description:
      "Best default for most people. Prefer native pages first, then use the best local route available.",
    chain: "Native site version -> Cache -> Ollama -> WebLLM -> Browser fallback",
    label: "Recommended",
    mode: "balanced",
    settingsPatch: {
      defaultMode: "balanced",
      startupMode: "auto",
      preferredFallbackProvider: "ollama",
      defaultFallbackProvider: "ollama",
      preferOllama: true,
      preferOfflineFallback: false,
      webllmAutoWarmup: false,
      providerPriorityOrder: ["ollama", "webllm", "wasm-nmt", "mock"],
    },
  },
  {
    id: "local-quality",
    icon: "quality",
    name: "Local Quality",
    description: "Lean into Ollama-first quality when you already have a strong local model setup.",
    chain: "Native site version -> Ollama -> Fallback",
    mode: "quality",
    settingsPatch: {
      defaultMode: "quality",
      startupMode: "enhanced",
      preferredFallbackProvider: "ollama",
      defaultFallbackProvider: "ollama",
      preferOllama: true,
      preferOfflineFallback: false,
      webllmAutoWarmup: true,
      providerPriorityOrder: ["ollama", "webllm", "wasm-nmt", "mock"],
    },
  },
  {
    id: "local-lightweight",
    icon: "feather",
    name: "Local Lightweight",
    description: "Keep more work in-browser with a lighter local path and less server dependence.",
    chain: "Native site version -> WebLLM -> Fallback",
    mode: "balanced",
    settingsPatch: {
      defaultMode: "balanced",
      startupMode: "auto",
      preferredFallbackProvider: "webllm",
      defaultFallbackProvider: "webllm",
      preferOllama: false,
      preferOfflineFallback: true,
      webllmAutoWarmup: true,
      providerPriorityOrder: ["webllm", "wasm-nmt", "ollama", "mock"],
    },
  },
  {
    id: "fast-compatibility",
    icon: "bolt",
    name: "Fast Compatibility",
    description: "Prioritize the widest compatibility and a quick path to usable page switching.",
    chain: "Native site version -> Browser translation -> Local assist",
    mode: "lite",
    settingsPatch: {
      defaultMode: "lite",
      startupMode: "lite",
      preferredFallbackProvider: "wasm-nmt",
      defaultFallbackProvider: "wasm-nmt",
      preferOllama: false,
      preferOfflineFallback: true,
      webllmAutoWarmup: false,
      providerPriorityOrder: ["wasm-nmt", "mock", "ollama", "webllm"],
    },
  },
] as const;

export const PAGE_BEHAVIOR_OPTIONS: Array<{
  value: DefaultPageBehavior;
  label: string;
  description: string;
}> = [
  {
    value: "unavailable-only",
    label: "Only translate when target language is unavailable",
    description:
      "Stay native-first and use translation only when the site does not support your target language.",
  },
  {
    value: "ask-first",
    label: "Always ask me",
    description: "Pause before switching or translating so you stay in control on each page.",
  },
  {
    value: "always-switch",
    label: "Always switch automatically",
    description: "Move to your preferred language as soon as a supported route is found.",
  },
  {
    value: "manual-only",
    label: "Manual only",
    description:
      "Do nothing by default and let you trigger every switch from the page launcher or dashboard.",
  },
] as const;

export function getStrategyOption(id: OnboardingStrategyId): TranslationStrategyOption {
  return TRANSLATION_STRATEGIES.find((strategy) => strategy.id === id) ?? TRANSLATION_STRATEGIES[0];
}

export function getStrategyIdFromSettings(settings: ExtensionSettings): OnboardingStrategyId {
  if (settings.defaultMode === "lite" || settings.preferredFallbackProvider === "wasm-nmt") {
    return "fast-compatibility";
  }

  if (settings.preferredFallbackProvider === "webllm") {
    return "local-lightweight";
  }

  if (settings.defaultMode === "quality") {
    return "local-quality";
  }

  return "smart-routing";
}

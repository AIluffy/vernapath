import {
  getSelectedFallbackProviderId,
  type DefaultMode,
  type DefaultPageBehavior,
  type ExtensionSettings,
} from "~/lib/platform/storage/settings";
import type { TranslationProviderId } from "~/lib/domains/translation/providers/base";
import type { FallbackTranslationMode } from "~/lib/domains/translation/selection";

export const ONBOARDING_STEPS = [
  { id: 1, label: "Welcome" },
  { id: 2, label: "Check" },
  { id: 3, label: "Strategy" },
  { id: 4, label: "Defaults" },
  { id: 5, label: "Done" },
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
  settingsPatch: Omit<Partial<ExtensionSettings>, "fallbackTranslation"> & {
    fallbackTranslation: Partial<ExtensionSettings["fallbackTranslation"]> & {
      mode?: FallbackTranslationMode;
      selection?: {
        selectedProviderId: TranslationProviderId;
      };
      providerConfigs?: Partial<
        Record<TranslationProviderId, { loadPolicy?: "manual" | "on-select" | "eager" }>
      >;
    };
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
      "Best default for most people. Prefer native pages first, then let Ollama lead with WebLLM and WASM NMT as backup layers.",
    chain: "Native site version -> Cache reuse -> Ollama -> WebLLM -> WASM NMT",
    label: "Recommended",
    mode: "balanced",
    settingsPatch: {
      defaultMode: "balanced",
      startupMode: "auto",
      fallbackTranslation: {
        mode: "auto-fallback",
        selection: {
          selectedProviderId: "ollama",
        },
      },
    },
  },
  {
    id: "local-quality",
    icon: "quality",
    name: "Local Quality",
    description:
      "Lean into Ollama-first quality when you already have a strong local model setup, with WebLLM and WASM NMT ready as backup paths.",
    chain: "Native site version -> Ollama -> WebLLM backup -> WASM NMT backup",
    mode: "quality",
    settingsPatch: {
      defaultMode: "quality",
      startupMode: "enhanced",
      fallbackTranslation: {
        mode: "auto-fallback",
        selection: {
          selectedProviderId: "ollama",
        },
        providerConfigs: {
          webllm: {
            loadPolicy: "eager",
          },
        },
      },
    },
  },
  {
    id: "local-lightweight",
    icon: "feather",
    name: "Local Lightweight",
    description:
      "Keep more work in-browser with a lighter local path and less server dependence, while retaining offline and local-model backups.",
    chain: "Native site version -> WebLLM -> WASM NMT backup -> Ollama backup",
    mode: "balanced",
    settingsPatch: {
      defaultMode: "balanced",
      startupMode: "auto",
      fallbackTranslation: {
        mode: "auto-fallback",
        selection: {
          selectedProviderId: "webllm",
        },
        providerConfigs: {
          webllm: {
            loadPolicy: "eager",
          },
        },
      },
    },
  },
  {
    id: "fast-compatibility",
    icon: "bolt",
    name: "Fast Compatibility",
    description:
      "Prioritize the widest compatibility and a quick path to usable page switching, with lightweight local translation taking over when needed.",
    chain: "Native site version -> WASM NMT -> Ollama/WebLLM when available",
    mode: "lite",
    settingsPatch: {
      defaultMode: "lite",
      startupMode: "lite",
      fallbackTranslation: {
        mode: "strict-selected-provider",
        selection: {
          selectedProviderId: "wasm-nmt",
        },
      },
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
  const preferredProviderId = getSelectedFallbackProviderId(settings);

  if (settings.defaultMode === "lite" || preferredProviderId === "wasm-nmt") {
    return "fast-compatibility";
  }

  if (preferredProviderId === "webllm") {
    return "local-lightweight";
  }

  if (settings.defaultMode === "quality") {
    return "local-quality";
  }

  return "smart-routing";
}

import type { DetectionProbeResult, SiteLanguageCapability } from "~/lib/domains/language/types";
import type { LlmDetectorOutput } from "~/lib/support/shared/llm-detector-schema";
import type {
  RecipeCacheOptions,
  SiteLanguageRecipe,
  SiteRecipeSource,
} from "~/lib/domains/language/recipe-types";
import { setCachedRecipe } from "~/lib/domains/language/recipe-cache";

export async function generateRecipeFromCapability(options: {
  url: string;
  capability: SiteLanguageCapability;
  probes: DetectionProbeResult[];
  source?: SiteRecipeSource;
  cacheOptions?: RecipeCacheOptions;
}): Promise<SiteLanguageRecipe | null> {
  return setCachedRecipe(options.url, options.capability, options.probes, {
    ...options.cacheOptions,
    source: options.source,
  });
}

export async function generateRecipeFromLlmResult(options: {
  url: string;
  baseCapability: SiteLanguageCapability;
  probes: DetectionProbeResult[];
  llmOutput: LlmDetectorOutput;
  cacheOptions?: RecipeCacheOptions;
}): Promise<SiteLanguageRecipe | null> {
  const capability: SiteLanguageCapability = {
    ...options.baseCapability,
    pageLang: options.llmOutput.currentLanguage ?? options.baseCapability.pageLang,
    switchMode: options.llmOutput.switchMode ?? options.baseCapability.switchMode,
    confidence: Math.max(options.baseCapability.confidence, options.llmOutput.confidence),
    triggerSelectorHint:
      options.llmOutput.triggerSelectorHint ?? options.baseCapability.triggerSelectorHint,
    itemSelectorHint: options.llmOutput.itemSelectorHint ?? options.baseCapability.itemSelectorHint,
    localeMap: {
      ...options.baseCapability.localeMap,
      ...options.llmOutput.localeMap,
    },
  };

  return setCachedRecipe(options.url, capability, options.probes, {
    ...options.cacheOptions,
    source: "llm",
  });
}

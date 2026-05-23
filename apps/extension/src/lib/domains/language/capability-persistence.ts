import type { LlmDetectorOutput } from "~/lib/support/shared/llm-detector-schema";
import type { DetectionProbeResult, SiteLanguageCapability } from "~/lib/domains/language/types";
import { getCachedCapability, setCachedCapability } from "~/lib/domains/language/capability-cache";
import { generateRecipeFromLlmResult } from "~/lib/domains/language/inference/recipe-generator";
import {
  getCachedRecipe,
  recipeToCapability,
  setCachedRecipe,
} from "~/lib/domains/language/recipe-cache";

export interface CapabilityPersistencePolicy {
  cacheEnabled: boolean;
  recipeCacheAllowed: boolean;
  recipeCacheEnabled: boolean;
  recipeCacheTtlHours: number;
  minConfidenceForSkippingLlm: number;
}

export async function hydrateCapabilityFromRecipeCache(
  url: string,
  policy: CapabilityPersistencePolicy,
): Promise<SiteLanguageCapability | null> {
  if (!policy.recipeCacheAllowed) {
    return null;
  }

  const recipe = getCachedRecipe(url, {
    enabled: policy.cacheEnabled && policy.recipeCacheEnabled,
    ttlHours: policy.recipeCacheTtlHours,
    minConfidence: policy.minConfidenceForSkippingLlm,
  });

  if (!recipe) {
    return null;
  }

  const hydrated = recipeToCapability(recipe);
  if (policy.cacheEnabled) {
    await setCachedCapability(url, hydrated.capability, []);
  }

  return hydrated.capability;
}

export function readCachedCapability(
  url: string,
  cacheEnabled: boolean,
  forceFresh: boolean,
): SiteLanguageCapability | null {
  if (!cacheEnabled || forceFresh) {
    return null;
  }

  return getCachedCapability(url);
}

export async function persistResolvedCapability(options: {
  url: string;
  capability: SiteLanguageCapability;
  probes: DetectionProbeResult[];
  policy: CapabilityPersistencePolicy;
  recipeSource?: "heuristic";
  llmOutput?: LlmDetectorOutput;
}): Promise<void> {
  const { url, capability, probes, policy, recipeSource, llmOutput } = options;

  if (policy.cacheEnabled) {
    await setCachedCapability(url, capability, probes);
  }

  if (!policy.recipeCacheAllowed || !policy.cacheEnabled || !policy.recipeCacheEnabled) {
    return;
  }

  if (llmOutput) {
    await generateRecipeFromLlmResult({
      url,
      baseCapability: capability,
      probes,
      llmOutput,
      cacheOptions: {
        enabled: policy.recipeCacheEnabled,
        ttlHours: policy.recipeCacheTtlHours,
      },
    });
    return;
  }

  await setCachedRecipe(url, capability, probes, {
    enabled: policy.recipeCacheEnabled,
    ttlHours: policy.recipeCacheTtlHours,
    source: recipeSource ?? "heuristic",
  });
}

import type { CapabilitySource, SiteLanguageCapability } from "~/lib/domains/language/types";

export type SiteRecipeSource = "heuristic" | "llm" | "verified";

export interface SiteLanguageRecipe {
  version: number;
  host: string;
  pathPattern: string;
  detectedLanguages: string[];
  currentLanguage?: string;
  switchMode?: SiteLanguageCapability["switchMode"];
  triggerSelectorHint?: string;
  itemSelectorHint?: string;
  containerSelectorHint?: string;
  activeItemHint?: string;
  localeMap: Record<string, string>;
  languageElementMap?: Record<string, string>;
  confidence: number;
  source: SiteRecipeSource;
  detectorHits: string[];
  createdAt: number;
  updatedAt: number;
  expiresAt: number;
  lastVerifiedAt?: number;
  verificationCount?: number;
}

export interface RecipeCacheOptions {
  enabled?: boolean;
  ttlHours?: number;
  minConfidence?: number;
}

export interface RecipeCapabilityHydrationResult {
  capability: SiteLanguageCapability;
  source: CapabilitySource;
}

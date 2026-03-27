export interface LanguageOption {
  code: string;
  label: string;
  source: "site" | "extension";
  available: boolean;
  active?: boolean;
}

export type CapabilitySource = "recipe" | "heuristic" | "heuristic+llm";

export interface SiteLanguageCapability {
  pageLang?: string;
  supportedLanguages: LanguageOption[];
  switchMode?: "url-path" | "query-param" | "dom-click" | "hreflang" | "unknown";
  confidence: number;
  capabilitySource?: CapabilitySource;
  detectorHits?: string[];
  recipeMatched?: boolean;
  recipeConfidence?: number;
  lastRecipeVerification?: "none" | "success" | "failed";
  triggerSelectorHint?: string;
  itemSelectorHint?: string;
  localeMap?: Record<string, string>;
  evidence?: string[];
}

export interface ResolvedLanguageEntry {
  code: string;
  label: string;
  mode: "native" | "translation";
  active: boolean;
  available: boolean;
  confidence?: number;
}

export interface DetectionProbeResult {
  detector: string;
  languages: string[];
  switchMode?: string;
  confidence: number;
  metadata?: Record<string, unknown>;
}

export type SwitchStatus = "success" | "partial" | "failed" | "unsupported";

export type LanguageUiStatus = "idle" | "switching" | "success" | "fallback" | "failed";

export type CanonicalLocaleCode = string;

export interface DetectionContext {
  documentRef: Document;
  url: string;
  windowRef: Window;
}

export interface LanguageAlternateLink {
  code: string;
  href: string;
}

export interface DomLanguageTarget {
  code: string;
  label: string;
  elementPath: string;
  kind: "select-option" | "click-item";
  controlPath?: string;
  optionValue?: string;
  containerPath?: string;
  triggerPath?: string;
  selectorHint?: string;
  score?: number;
  isActiveHint?: boolean;
}

export interface DomLanguageCandidateScore {
  role: "trigger" | "container" | "item";
  elementPath: string;
  score: number;
  selectorHint?: string;
  text?: string;
}

export interface DomLanguageCandidateHint {
  elementPath: string;
  selectorHint?: string;
  text?: string;
  score: number;
}

export interface DomLanguageMenuMetadata {
  items: DomLanguageTarget[];
  containerSelectorHint?: string;
  triggerSelectorHint?: string;
  itemSelectorHint?: string;
  languageElementMap?: Record<string, string>;
  candidates?: DomLanguageCandidateScore[];
  triggerCandidates?: DomLanguageCandidateHint[];
  itemCandidates?: DomLanguageCandidateHint[];
  activeItemHint?: string;
}

export interface LanguageSnapshot {
  url: string;
  documentLang?: string;
  sampledLanguage?: string;
}

export interface SwitchVerificationResult {
  status: SwitchStatus;
  urlMatched: boolean;
  documentLangMatched: boolean;
  textSignalChanged: boolean;
  targetLanguage: string;
  finalLanguage?: string;
  confidence: number;
}

export interface NativeSwitchAttemptResult {
  status: SwitchStatus;
  targetLanguage: string;
  switchMode?: SiteLanguageCapability["switchMode"];
  verification: SwitchVerificationResult;
  capability: SiteLanguageCapability;
  failureReason?: string;
}

export interface LanguageSwitcher {
  canSwitchTo(lang: string): Promise<boolean> | boolean;
  switchTo(lang: string): Promise<void>;
}

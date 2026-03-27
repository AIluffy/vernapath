export interface LlmDetectorDomCandidateSummary {
  label: string;
  code?: string;
  elementPath: string;
  selectorHint?: string;
  score?: number;
}

export interface LlmDetectorInputSummary {
  url: string;
  documentLang?: string;
  title?: string;
  hreflang: Array<{ code: string; href?: string }>;
  localeUrl?: {
    languages: string[];
    switchMode?: string;
    confidence: number;
  };
  localeQuery?: {
    languages: string[];
    switchMode?: string;
    confidence: number;
  };
  domLanguageMenu?: {
    languages: string[];
    confidence: number;
    triggerCandidates: LlmDetectorDomCandidateSummary[];
    itemCandidates: LlmDetectorDomCandidateSummary[];
    activeItemHint?: string;
    triggerSelectorHint?: string;
    itemSelectorHint?: string;
  };
  aggregated: {
    pageLang?: string;
    switchMode?: string;
    confidence: number;
    supportedLanguages: string[];
    conflictingDetectors: string[];
    detectorHits: string[];
  };
}

export interface LlmDetectorOutput {
  hasLanguageSwitcher: boolean;
  currentLanguage?: string;
  supportedLanguages: string[];
  switchMode?: "url-path" | "query-param" | "dom-click" | "hreflang" | "unknown";
  triggerSelectorHint?: string;
  itemSelectorHint?: string;
  localeMap: Record<string, string>;
  confidence: number;
  reasoning: string[];
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

export function isLlmDetectorOutput(value: unknown): value is LlmDetectorOutput {
  if (!value || typeof value !== "object") {
    return false;
  }

  const candidate = value as Partial<LlmDetectorOutput>;
  return (
    typeof candidate.hasLanguageSwitcher === "boolean" &&
    isStringArray(candidate.supportedLanguages) &&
    typeof candidate.confidence === "number" &&
    Array.isArray(candidate.reasoning) &&
    typeof candidate.localeMap === "object" &&
    candidate.localeMap !== null
  );
}

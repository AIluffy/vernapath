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

const VALID_SWITCH_MODES = new Set<LlmDetectorOutput["switchMode"]>([
  "url-path",
  "query-param",
  "dom-click",
  "hreflang",
  "unknown",
]);

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

function normalizeString(value: unknown): string | undefined {
  if (typeof value !== "string") {
    return undefined;
  }

  const normalized = value.trim();
  return normalized ? normalized : undefined;
}

function normalizeStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return Array.from(
    new Set(
      value.map((item) => normalizeString(item)).filter((item): item is string => Boolean(item)),
    ),
  );
}

function normalizeLocaleMap(value: unknown): Record<string, string> {
  if (!value || typeof value !== "object") {
    return {};
  }

  return Object.fromEntries(
    Object.entries(value)
      .map(([key, mapValue]) => [normalizeString(key), normalizeString(mapValue)] as const)
      .filter((entry): entry is [string, string] => Boolean(entry[0] && entry[1])),
  );
}

function normalizeConfidence(value: unknown): number | undefined {
  if (typeof value !== "number" || Number.isNaN(value)) {
    return undefined;
  }

  return Math.max(0, Math.min(1, value));
}

export function normalizeLlmDetectorOutput(value: unknown): Partial<LlmDetectorOutput> | null {
  if (!value || typeof value !== "object") {
    return null;
  }

  const candidate = value as Partial<LlmDetectorOutput>;
  const supportedLanguages = normalizeStringArray(candidate.supportedLanguages);
  const reasoning = normalizeStringArray(candidate.reasoning);
  const localeMap = normalizeLocaleMap(candidate.localeMap);
  const currentLanguage = normalizeString(candidate.currentLanguage);
  const triggerSelectorHint = normalizeString(candidate.triggerSelectorHint);
  const itemSelectorHint = normalizeString(candidate.itemSelectorHint);
  const switchMode =
    typeof candidate.switchMode === "string" && VALID_SWITCH_MODES.has(candidate.switchMode)
      ? candidate.switchMode
      : undefined;
  const confidence = normalizeConfidence(candidate.confidence);

  if (
    typeof candidate.hasLanguageSwitcher !== "boolean" &&
    supportedLanguages.length === 0 &&
    confidence === undefined &&
    reasoning.length === 0 &&
    Object.keys(localeMap).length === 0
  ) {
    return null;
  }

  return {
    hasLanguageSwitcher:
      typeof candidate.hasLanguageSwitcher === "boolean"
        ? candidate.hasLanguageSwitcher
        : supportedLanguages.length > 1,
    currentLanguage,
    supportedLanguages,
    switchMode,
    triggerSelectorHint,
    itemSelectorHint,
    localeMap,
    confidence,
    reasoning,
  };
}

export function isLlmDetectorOutput(value: unknown): value is LlmDetectorOutput {
  const candidate = normalizeLlmDetectorOutput(value);
  if (!candidate) {
    return false;
  }

  return (
    typeof candidate.hasLanguageSwitcher === "boolean" &&
    isStringArray(candidate.supportedLanguages) &&
    typeof candidate.confidence === "number" &&
    Array.isArray(candidate.reasoning) &&
    typeof candidate.localeMap === "object" &&
    candidate.localeMap !== null
  );
}

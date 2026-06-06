import type {
  DetectionProbeResult,
  DomLanguageCandidateHint,
  DomLanguageCandidateScore,
  DomLanguageMenuMetadata,
  DomLanguageTarget,
} from "~/lib/domains/language/types";
import type { SiteLanguageRecipe } from "~/lib/domains/language/recipe-types";
import { normalizeWhitespace, uniqueBy } from "~/utils";
import {
  LANGUAGE_NAME_TO_LOCALE,
  LOCALE_ALIAS_MAP,
} from "~/lib/domains/language/normalization/locale-map";
import {
  getLocaleLabel,
  matchLocaleLoose,
} from "~/lib/domains/language/normalization/locale-matcher";
import { normalizeLocaleCode } from "~/lib/domains/language/normalization/locale-normalizer";
import { detectLocaleFromUrl } from "~/lib/domains/language/detection/locale-url";
import { isInsideExtensionUi } from "~/lib/platform/dom/extension-ui";
import { reportSuppressedError } from "~/lib/support/shared/errors";

const CLICKABLE_SELECTORS = [
  "button",
  "a[href]",
  "summary",
  '[role="button"]',
  '[role="menuitem"]',
  '[role="option"]',
  '[role="tab"]',
  "[aria-expanded]",
].join(", ");

const CONTAINER_SELECTORS = [
  '[role="menu"]',
  '[role="listbox"]',
  "[popover]",
  "[data-headlessui-state]",
  "dialog",
  "menu",
  "ul",
  "ol",
  "nav",
  "details",
].join(", ");

const LANGUAGE_TRIGGER_PATTERN =
  /(language|lang|locale|中文|简体|繁體|日本語|english|portuguese|fran[cç]ais|espa[ñn]ol|deutsch)/i;
const MIN_CLICK_TARGET_SCORE = 0.7;

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function includesNormalizedTerm(text: string, term: string): boolean {
  const escapedTerm = escapeRegExp(term);

  return new RegExp(`(^|[^\\p{L}\\p{N}])${escapedTerm}(?=$|[^\\p{L}\\p{N}])`, "iu").test(text);
}

function hasNonAscii(value: string): boolean {
  return Array.from(value).some((character) => (character.codePointAt(0) ?? 0) > 0x7f);
}

function hasExplicitLanguageLabel(text: string): boolean {
  return extractExplicitCandidateCodes(text).length > 0;
}

function hasMenuTriggerAffordance(element: HTMLElement): boolean {
  return (
    element.hasAttribute("aria-expanded") ||
    element.hasAttribute("aria-haspopup") ||
    element.matches('[role="button"], button, summary')
  );
}

function buildElementPath(element: Element): string {
  const segments: string[] = [];
  let current: Element | null = element;

  while (current && segments.length < 5) {
    if (current.id) {
      segments.unshift(`#${CSS.escape(current.id)}`);
      break;
    }

    const tagName = current.tagName.toLowerCase();
    const siblings = current.parentElement
      ? Array.from(current.parentElement.children).filter(
          (child) => child.tagName === current?.tagName,
        )
      : [];
    const index = siblings.length > 1 ? siblings.indexOf(current) + 1 : undefined;

    segments.unshift(index ? `${tagName}:nth-of-type(${index})` : tagName);
    current = current.parentElement;
  }

  return segments.join(" > ");
}

function buildSelectorHint(element: Element): string {
  if (element.id) {
    return `#${CSS.escape(element.id)}`;
  }

  const ariaLabel = element.getAttribute("aria-label");
  if (ariaLabel) {
    return `${element.tagName.toLowerCase()}[aria-label="${CSS.escape(ariaLabel)}"]`;
  }

  const role = element.getAttribute("role");
  if (role) {
    return `${element.tagName.toLowerCase()}[role="${role}"]`;
  }

  const dataTestId = element.getAttribute("data-testid");
  if (dataTestId) {
    return `${element.tagName.toLowerCase()}[data-testid="${CSS.escape(dataTestId)}"]`;
  }

  return element.tagName.toLowerCase();
}

function extractCandidateCodes(text: string): string[] {
  const normalizedText = normalizeWhitespace(text).toLowerCase();
  if (!normalizedText) {
    return [];
  }

  const codes = new Set<string>();
  const localeTokens = normalizedText.match(/\b[a-z]{2,3}(?:[-_][a-z]{2,4})?\b/gi) ?? [];

  for (const token of localeTokens) {
    const normalized = normalizeLocaleCode(token);
    if (normalized) {
      codes.add(normalized);
    }
  }

  for (const [name, locale] of Object.entries(LANGUAGE_NAME_TO_LOCALE)) {
    if (includesNormalizedTerm(normalizedText, name)) {
      codes.add(locale);
    }
  }

  for (const [alias, locale] of Object.entries(LOCALE_ALIAS_MAP)) {
    if (includesNormalizedTerm(normalizedText, alias)) {
      codes.add(locale);
    }
  }

  return Array.from(codes);
}

function normalizeExplicitLocaleLabel(text: string): string | undefined {
  const normalizedText = normalizeWhitespace(text);
  if (!normalizedText) {
    return undefined;
  }

  const normalizedKey = normalizedText.replace(/_/g, "-").toLowerCase();
  const knownLocale = LOCALE_ALIAS_MAP[normalizedKey];
  if (knownLocale) {
    return knownLocale;
  }

  if (/^[a-z]{2,3}(?:[-_][a-z]{2,4})+$/i.test(normalizedText)) {
    return normalizeLocaleCode(normalizedText);
  }

  return undefined;
}

function extractExplicitCandidateCodes(text: string): string[] {
  const normalizedText = normalizeWhitespace(text).toLowerCase();
  if (!normalizedText) {
    return [];
  }

  const codes = new Set<string>();
  const explicitLocale = normalizeExplicitLocaleLabel(text);
  if (explicitLocale) {
    codes.add(explicitLocale);
  }

  for (const [name, locale] of Object.entries(LANGUAGE_NAME_TO_LOCALE)) {
    if (includesNormalizedTerm(normalizedText, name)) {
      codes.add(locale);
    }
  }

  for (const [alias, locale] of Object.entries(LOCALE_ALIAS_MAP)) {
    if ((alias.length > 2 || hasNonAscii(alias)) && includesNormalizedTerm(normalizedText, alias)) {
      codes.add(locale);
    }
  }

  return Array.from(codes);
}

function extractCandidateCodesFromHref(href: string, baseUrl: string): string[] {
  try {
    const absoluteUrl = new URL(href, baseUrl).toString();
    return detectLocaleFromUrl(absoluteUrl).languages;
  } catch (error: unknown) {
    reportSuppressedError("dom-language-menu", "Failed to extract locale from href.", error, {
      href,
      baseUrl,
    });
    return [];
  }
}

function extractSelectOptionCodes(option: HTMLOptionElement): string[] {
  const valueCodes = extractCandidateCodes(option.value);
  const labelCodes = extractCandidateCodes(option.label);
  const textCodes = extractCandidateCodes(option.textContent ?? "");

  return uniqueBy([...valueCodes, ...labelCodes, ...textCodes], (code) => code);
}

function scoreTrigger(element: HTMLElement): number {
  let score = 0;
  const text = normalizeWhitespace(element.innerText || element.textContent || "");
  const hasAffordance = hasMenuTriggerAffordance(element);

  if (LANGUAGE_TRIGGER_PATTERN.test(text) && hasAffordance) {
    score += 0.45;
  }

  if (element.hasAttribute("aria-expanded")) {
    score += 0.2;
  }

  if (element.getAttribute("aria-haspopup")) {
    score += 0.15;
  }

  if (element.matches('[role="button"], button, summary')) {
    score += 0.1;
  }

  return score;
}

function findBestTrigger(
  documentRef: Document,
  item: HTMLElement,
  cachedRecipe?: SiteLanguageRecipe | null,
): HTMLElement | null {
  const hintedTrigger = cachedRecipe?.triggerSelectorHint
    ? documentRef.querySelector<HTMLElement>(cachedRecipe.triggerSelectorHint)
    : null;
  if (hintedTrigger) {
    return hintedTrigger;
  }

  const localCandidates = [
    item.closest<HTMLElement>('[aria-expanded], [aria-haspopup], details, [role="button"]'),
    item.previousElementSibling as HTMLElement | null,
    item.parentElement?.previousElementSibling as HTMLElement | null,
  ].filter((candidate): candidate is HTMLElement => Boolean(candidate));

  const scoredLocalCandidate = localCandidates
    .map((candidate) => ({
      candidate,
      score: scoreTrigger(candidate),
    }))
    .sort((left, right) => right.score - left.score)[0];

  if (scoredLocalCandidate?.score > 0.15) {
    return scoredLocalCandidate.candidate;
  }

  return (
    Array.from(documentRef.querySelectorAll<HTMLElement>(CLICKABLE_SELECTORS))
      .map((candidate) => ({
        candidate,
        score: scoreTrigger(candidate),
      }))
      .filter((candidate) => candidate.score > 0.35)
      .sort((left, right) => right.score - left.score)[0]?.candidate ?? null
  );
}

function findContainer(
  documentRef: Document,
  item: HTMLElement,
  cachedRecipe?: SiteLanguageRecipe | null,
): HTMLElement | null {
  const hintedContainer = cachedRecipe?.containerSelectorHint
    ? documentRef.querySelector<HTMLElement>(cachedRecipe.containerSelectorHint)
    : null;
  if (hintedContainer) {
    return hintedContainer;
  }

  return item.closest<HTMLElement>(CONTAINER_SELECTORS) ?? item.parentElement ?? null;
}

function createCandidateScore(
  role: DomLanguageCandidateScore["role"],
  element: Element,
  score: number,
): DomLanguageCandidateScore {
  return {
    role,
    elementPath: buildElementPath(element),
    score,
    selectorHint: buildSelectorHint(element),
    text:
      normalizeWhitespace((element as HTMLElement).innerText || element.textContent || "") ||
      undefined,
  };
}

function detectSelectTargets(
  documentRef: Document,
  candidateScores: DomLanguageCandidateScore[],
): DomLanguageTarget[] {
  return Array.from(documentRef.querySelectorAll<HTMLSelectElement>("select"))
    .filter((select) => !isInsideExtensionUi(select))
    .flatMap((select) => {
      candidateScores.push(createCandidateScore("container", select, 0.9));

      const options = Array.from(select.options)
        .map<DomLanguageTarget | null>((option) => {
          const codes = extractSelectOptionCodes(option);

          const code = codes[0];
          if (!code) {
            return null;
          }

          candidateScores.push(createCandidateScore("item", option, 0.92));

          return {
            code,
            label: normalizeWhitespace(option.label || getLocaleLabel(code)),
            elementPath: buildElementPath(option),
            controlPath: buildElementPath(select),
            selectorHint: buildSelectorHint(select),
            kind: "select-option",
            optionValue: option.value,
            score: 0.92,
          } satisfies DomLanguageTarget;
        })
        .filter((target): target is DomLanguageTarget => target !== null);

      return uniqueBy(options, (option) => `${option.controlPath}:${option.code}`);
    });
}

function detectClickableTargets(
  documentRef: Document,
  cachedRecipe: SiteLanguageRecipe | null,
  candidateScores: DomLanguageCandidateScore[],
): DomLanguageTarget[] {
  const hintedNodes = cachedRecipe?.itemSelectorHint
    ? Array.from(documentRef.querySelectorAll<HTMLElement>(cachedRecipe.itemSelectorHint))
    : [];

  const candidateNodes = uniqueBy(
    [
      ...hintedNodes,
      ...Array.from(documentRef.querySelectorAll<HTMLElement>(CLICKABLE_SELECTORS)),
      ...Array.from(
        documentRef.querySelectorAll<HTMLElement>('[role="menuitem"], [role="option"]'),
      ),
    ],
    (element) => buildElementPath(element),
  ).filter((element) => !isInsideExtensionUi(element));

  return candidateNodes
    .map<DomLanguageTarget | null>((element) => {
      const text = normalizeWhitespace(element.innerText || element.textContent || "");
      if (!text || text.length > 72) {
        return null;
      }

      const candidateCodes = uniqueBy(
        [
          ...extractExplicitCandidateCodes(text),
          ...extractCandidateCodes(element.getAttribute("hreflang") ?? ""),
          ...(element instanceof HTMLAnchorElement
            ? extractCandidateCodesFromHref(
                element.getAttribute("href") ?? element.href,
                documentRef.baseURI,
              )
            : []),
        ],
        (code) => code,
      );
      const code = matchLocaleLoose(text, candidateCodes) ?? candidateCodes[0];
      if (!code) {
        return null;
      }

      const container = findContainer(documentRef, element, cachedRecipe);
      const trigger = findBestTrigger(documentRef, element, cachedRecipe);
      let score = 0.48;

      if (element.matches('[role="menuitem"], [role="option"]')) {
        score += 0.22;
      }

      if (container?.matches(CONTAINER_SELECTORS)) {
        score += 0.14;
      }

      if (trigger) {
        score += Math.min(scoreTrigger(trigger), 0.25);
      }

      if (cachedRecipe?.localeMap?.[code] && cachedRecipe.localeMap[code] === code) {
        score += 0.1;
      }

      if (score < MIN_CLICK_TARGET_SCORE && !hasExplicitLanguageLabel(text)) {
        return null;
      }

      const isActiveHint =
        element.getAttribute("aria-current") === "true" ||
        element.getAttribute("aria-selected") === "true" ||
        element.getAttribute("aria-checked") === "true" ||
        /\b(active|current|selected)\b/i.test(element.className);

      candidateScores.push(createCandidateScore("item", element, score));
      if (container) {
        candidateScores.push(createCandidateScore("container", container, score - 0.1));
      }
      if (trigger) {
        candidateScores.push(createCandidateScore("trigger", trigger, scoreTrigger(trigger)));
      }

      return {
        code,
        label: text,
        elementPath: buildElementPath(element),
        containerPath: container ? buildElementPath(container) : undefined,
        triggerPath: trigger ? buildElementPath(trigger) : undefined,
        selectorHint: buildSelectorHint(element),
        kind: "click-item",
        score,
        isActiveHint,
      } satisfies DomLanguageTarget;
    })
    .filter((target): target is DomLanguageTarget => target !== null)
    .sort((left, right) => (right.score ?? 0) - (left.score ?? 0));
}

function buildMetadata(
  items: DomLanguageTarget[],
  candidateScores: DomLanguageCandidateScore[],
): DomLanguageMenuMetadata {
  const triggerCandidates = uniqueBy(
    candidateScores
      .filter((candidate) => candidate.role === "trigger")
      .sort((left, right) => right.score - left.score),
    (candidate) => `${candidate.elementPath}:${candidate.selectorHint ?? ""}`,
  )
    .slice(0, 8)
    .map<DomLanguageCandidateHint>((candidate) => ({
      elementPath: candidate.elementPath,
      selectorHint: candidate.selectorHint,
      text: candidate.text,
      score: candidate.score,
    }));
  const itemCandidates = uniqueBy(
    candidateScores
      .filter((candidate) => candidate.role === "item")
      .sort((left, right) => right.score - left.score),
    (candidate) => `${candidate.elementPath}:${candidate.selectorHint ?? ""}`,
  )
    .slice(0, 12)
    .map<DomLanguageCandidateHint>((candidate) => ({
      elementPath: candidate.elementPath,
      selectorHint: candidate.selectorHint,
      text: candidate.text,
      score: candidate.score,
    }));
  const topTrigger = triggerCandidates[0];
  const topContainer = candidateScores
    .filter((candidate) => candidate.role === "container")
    .sort((left, right) => right.score - left.score)[0];
  const topItem = itemCandidates[0];
  const activeItemHint =
    items.find((item) => item.isActiveHint)?.elementPath ??
    items.find((item) => /\b(active|current|selected)\b/i.test(item.label))?.elementPath;

  return {
    items,
    triggerSelectorHint: topTrigger?.selectorHint ?? topTrigger?.elementPath,
    containerSelectorHint: topContainer?.selectorHint ?? topContainer?.elementPath,
    itemSelectorHint: topItem?.selectorHint ?? topItem?.elementPath,
    languageElementMap: Object.fromEntries(
      items.map((item) => [item.code, getLanguageElementMapValue(item)]),
    ),
    candidates: uniqueBy(
      candidateScores.sort((left, right) => right.score - left.score),
      (candidate) => `${candidate.role}:${candidate.elementPath}`,
    ).slice(0, 20),
    triggerCandidates,
    itemCandidates,
    activeItemHint,
  };
}

function getLanguageElementMapValue(item: DomLanguageTarget): string {
  return item.kind === "select-option" ? item.elementPath : (item.selectorHint ?? item.elementPath);
}

export function detectDomLanguageMenu(
  documentRef: Document,
  cachedRecipe: SiteLanguageRecipe | null = null,
): DetectionProbeResult {
  const candidateScores: DomLanguageCandidateScore[] = [];
  const items = uniqueBy(
    [
      ...detectSelectTargets(documentRef, candidateScores),
      ...detectClickableTargets(documentRef, cachedRecipe, candidateScores),
    ],
    (item) => `${item.kind}:${item.code}:${item.elementPath}:${item.controlPath ?? ""}`,
  );

  const metadata = items.length > 0 ? buildMetadata(items, candidateScores) : undefined;
  const averageScore =
    items.length > 0
      ? items.reduce((total, item) => total + (item.score ?? 0.55), 0) / items.length
      : 0;

  return {
    detector: "dom-language-menu",
    languages: uniqueBy(items, (item) => item.code).map((item) => item.code),
    switchMode: items.length > 0 ? "dom-click" : undefined,
    confidence: items.length > 0 ? Math.min(0.96, averageScore) : 0,
    metadata: metadata as unknown as Record<string, unknown>,
  };
}

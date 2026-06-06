import type {
  DetectionProbeResult,
  DomLanguageMenuMetadata,
  DomLanguageTarget,
  LanguageSwitcher,
} from "~/lib/domains/language/types";
import { sleep } from "~/utils";
import { reportSuppressedError } from "~/lib/support/shared/errors";
import { matchLocaleLoose } from "~/lib/domains/language/normalization/locale-matcher";
import { getCachedRecipe } from "~/lib/domains/language/recipe-cache";

interface DomClickSwitcherOptions {
  documentRef?: Document;
  probes: DetectionProbeResult[];
  url?: string;
  useRecipeHints?: boolean;
  windowRef?: Window;
}

function isUrlLikeOptionValue(value: string | undefined): value is string {
  return Boolean(value && /^(?:\/|\.\/|\.\.\/|https?:\/\/|\?)/i.test(value));
}

function getDomMetadata(probes: DetectionProbeResult[]): DomLanguageMenuMetadata | null {
  return (
    (probes.find((probe) => probe.detector === "dom-language-menu")?.metadata as
      | DomLanguageMenuMetadata
      | undefined) ?? null
  );
}

function getTargetElement(documentRef: Document, target: DomLanguageTarget): HTMLElement | null {
  return (
    documentRef.querySelector<HTMLElement>(target.elementPath) ??
    (target.selectorHint ? documentRef.querySelector<HTMLElement>(target.selectorHint) : null)
  );
}

function getElementByAnySelector(
  documentRef: Document,
  selectors: Array<string | undefined>,
): HTMLElement | null {
  for (const selector of selectors) {
    if (!selector) {
      continue;
    }

    const element = documentRef.querySelector<HTMLElement>(selector);
    if (element) {
      return element;
    }
  }

  return null;
}

async function waitForCondition(
  getValue: () => boolean,
  timeoutMs = 700,
  intervalMs = 80,
): Promise<boolean> {
  const startedAt = Date.now();

  while (Date.now() - startedAt < timeoutMs) {
    if (getValue()) {
      return true;
    }

    await sleep(intervalMs);
  }

  return getValue();
}

export class DomClickSwitcher implements LanguageSwitcher {
  private readonly documentRef: Document;
  private readonly probes: DetectionProbeResult[];
  private readonly url: string;
  private readonly useRecipeHints: boolean;
  private readonly windowRef: Window;

  constructor(options: DomClickSwitcherOptions) {
    this.documentRef = options.documentRef ?? document;
    this.probes = options.probes;
    this.url = options.url ?? window.location.href;
    this.useRecipeHints = options.useRecipeHints ?? true;
    this.windowRef = options.windowRef ?? window;
  }

  private getMetadata(): DomLanguageMenuMetadata | null {
    return getDomMetadata(this.probes);
  }

  private resolveTarget(lang: string): DomLanguageTarget | undefined {
    const metadata = this.getMetadata();
    const targets = metadata?.items ?? [];
    const matchedCode = matchLocaleLoose(
      lang,
      targets.map((target) => target.code),
    );

    if (!matchedCode) {
      return undefined;
    }

    const recipe = this.useRecipeHints ? getCachedRecipe(this.url) : null;
    const hintedPath = recipe?.languageElementMap?.[matchedCode];
    const hintedMetadataTarget = metadata?.itemCandidates?.find(
      (candidate) =>
        candidate.selectorHint &&
        targets.some(
          (target) => target.code === matchedCode && target.selectorHint === candidate.selectorHint,
        ),
    );

    return (
      targets.find(
        (target) =>
          target.code === matchedCode &&
          (target.selectorHint === hintedPath || target.elementPath === hintedPath),
      ) ??
      targets.find(
        (target) =>
          target.code === matchedCode && target.selectorHint === hintedMetadataTarget?.selectorHint,
      ) ??
      targets.find((target) => target.code === matchedCode)
    );
  }

  private resolveTrigger(target: DomLanguageTarget): HTMLElement | null {
    const metadata = this.getMetadata();
    const recipe = this.useRecipeHints ? getCachedRecipe(this.url) : null;

    return getElementByAnySelector(this.documentRef, [
      target.triggerPath,
      recipe?.triggerSelectorHint,
      metadata?.triggerSelectorHint,
      metadata?.triggerCandidates?.[0]?.selectorHint,
      metadata?.triggerCandidates?.[1]?.selectorHint,
    ]);
  }

  private resolveContainer(target: DomLanguageTarget): HTMLElement | null {
    const metadata = this.getMetadata();
    const recipe = this.useRecipeHints ? getCachedRecipe(this.url) : null;

    return getElementByAnySelector(this.documentRef, [
      target.containerPath,
      recipe?.containerSelectorHint,
      metadata?.containerSelectorHint,
    ]);
  }

  private async openLanguageMenu(target: DomLanguageTarget): Promise<void> {
    const trigger = this.resolveTrigger(target);
    if (!trigger) {
      throw new Error(`Unable to locate a language menu trigger for ${target.code}.`);
    }

    const expandedBeforeClick = trigger.getAttribute("aria-expanded");
    const targetElement = getTargetElement(this.documentRef, target);
    if (targetElement) {
      return;
    }

    trigger.click();

    await waitForCondition(() => {
      if (getTargetElement(this.documentRef, target)) {
        return true;
      }

      const expandedAfterClick = trigger.getAttribute("aria-expanded");
      return expandedBeforeClick !== expandedAfterClick && expandedAfterClick === "true";
    });
  }

  canSwitchTo(lang: string): Promise<boolean> {
    return Promise.resolve(Boolean(this.resolveTarget(lang)));
  }

  resolveTargetUrl(lang: string): string | undefined {
    const target = this.resolveTarget(lang);
    if (target?.kind !== "select-option" || !isUrlLikeOptionValue(target.optionValue)) {
      return undefined;
    }

    try {
      return new URL(target.optionValue, this.url).toString();
    } catch (error: unknown) {
      reportSuppressedError("dom-click-switcher", "Failed to resolve target option URL.", error, {
        optionValue: target.optionValue,
        baseUrl: this.url,
      });
      return undefined;
    }
  }

  async switchTo(lang: string): Promise<void> {
    const target = this.resolveTarget(lang);
    if (!target) {
      throw new Error(`Unsupported DOM switch target: ${lang}`);
    }

    if (target.kind === "select-option") {
      const targetUrl = this.resolveTargetUrl(lang);
      if (targetUrl) {
        this.windowRef.location.assign(targetUrl);
        return;
      }

      const select = target.controlPath
        ? this.documentRef.querySelector<HTMLSelectElement>(target.controlPath)
        : null;
      if (!select || target.optionValue === undefined) {
        throw new Error(`Missing select control or option value for ${lang}.`);
      }

      select.value = target.optionValue;
      select.dispatchEvent(new Event("input", { bubbles: true }));
      select.dispatchEvent(new Event("change", { bubbles: true }));
      return;
    }

    await this.openLanguageMenu(target);

    await waitForCondition(
      () =>
        Boolean(this.resolveContainer(target)) ||
        Boolean(getTargetElement(this.documentRef, target)),
      700,
      80,
    );

    const element = getTargetElement(this.documentRef, target) ?? null;

    if (!element) {
      throw new Error(
        `Unable to find the target language item for ${lang} after opening the menu.`,
      );
    }

    element.click();
  }
}

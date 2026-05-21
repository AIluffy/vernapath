import type { DetectionProbeResult, SiteLanguageCapability } from "~/lib/domains/language/types";
import { DomClickSwitcher } from "~/lib/domains/language/switching/dom-click-switcher";
import { QuerySwitcher } from "~/lib/domains/language/switching/query-switcher";
import { UrlSwitcher } from "~/lib/domains/language/switching/url-switcher";

export interface SwitchAttempt {
  mode: SiteLanguageCapability["switchMode"];
  navigation: boolean;
  canSwitchTo(lang: string): Promise<boolean> | boolean;
  switchTo(lang: string): Promise<void>;
  resolveTargetUrl?: (lang: string) => string | undefined;
}

export function buildNativeSwitchAttempts(
  probes: DetectionProbeResult[],
  documentRef: Document,
  url: string,
  useRecipeHints: boolean,
): SwitchAttempt[] {
  const domSwitcher = new DomClickSwitcher({ documentRef, probes, url, useRecipeHints });
  const urlSwitcher = new UrlSwitcher({ probes, url, preferAlternates: false });
  const querySwitcher = new QuerySwitcher({ probes, url });
  const hreflangSwitcher = new UrlSwitcher({ probes, url, preferAlternates: true });

  return [
    {
      mode: "dom-click",
      navigation: true,
      canSwitchTo: (lang) => Boolean(domSwitcher.resolveTargetUrl(lang)),
      switchTo: (lang) => domSwitcher.switchTo(lang),
      resolveTargetUrl: (lang) => domSwitcher.resolveTargetUrl(lang),
    },
    {
      mode: "dom-click",
      navigation: false,
      canSwitchTo: (lang) => domSwitcher.canSwitchTo(lang),
      switchTo: (lang) => domSwitcher.switchTo(lang),
    },
    {
      mode: "url-path",
      navigation: true,
      canSwitchTo: (lang) => urlSwitcher.canSwitchTo(lang),
      switchTo: (lang) => urlSwitcher.switchTo(lang),
      resolveTargetUrl: (lang) => urlSwitcher.resolveTargetUrl(lang),
    },
    {
      mode: "query-param",
      navigation: true,
      canSwitchTo: (lang) => querySwitcher.canSwitchTo(lang),
      switchTo: (lang) => querySwitcher.switchTo(lang),
      resolveTargetUrl: (lang) => querySwitcher.resolveTargetUrl(lang),
    },
    {
      mode: "hreflang",
      navigation: true,
      canSwitchTo: (lang) => hreflangSwitcher.canSwitchTo(lang),
      switchTo: (lang) => hreflangSwitcher.switchTo(lang),
      resolveTargetUrl: (lang) => hreflangSwitcher.resolveTargetUrl(lang),
    },
  ];
}

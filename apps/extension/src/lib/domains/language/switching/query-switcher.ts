import type { DetectionProbeResult, LanguageSwitcher } from "~/lib/domains/language/types";
import { QUERY_LANGUAGE_KEYS } from "~/lib/domains/language/normalization/locale-map";
import { normalizeLocaleCode } from "~/lib/domains/language/normalization/locale-normalizer";

interface QuerySwitcherOptions {
  probes: DetectionProbeResult[];
  url?: string;
  windowRef?: Window;
}

export class QuerySwitcher implements LanguageSwitcher {
  private readonly url: string;
  private readonly probes: DetectionProbeResult[];
  private readonly windowRef: Window;

  constructor(options: QuerySwitcherOptions) {
    this.url = options.url ?? window.location.href;
    this.probes = options.probes;
    this.windowRef = options.windowRef ?? window;
  }

  private resolveQueryKey(): string {
    const probe = this.probes.find((candidate) => candidate.detector === "locale-query");
    const detectedKey = (probe?.metadata?.queryKey as string | undefined)?.trim();
    return detectedKey || QUERY_LANGUAGE_KEYS[0];
  }

  resolveTargetUrl(lang: string): string | undefined {
    const targetLocale = normalizeLocaleCode(lang);
    if (!targetLocale) {
      return undefined;
    }

    const parsed = new URL(this.url);
    parsed.searchParams.set(this.resolveQueryKey(), targetLocale);
    return parsed.toString();
  }

  canSwitchTo(lang: string): boolean {
    return Boolean(this.resolveTargetUrl(lang));
  }

  async switchTo(lang: string): Promise<void> {
    const targetUrl = this.resolveTargetUrl(lang);
    if (!targetUrl) {
      throw new Error(`Unsupported query switch target: ${lang}`);
    }

    this.windowRef.location.assign(targetUrl);
  }
}

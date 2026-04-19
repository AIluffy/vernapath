import type {
  DetectionProbeResult,
  LanguageAlternateLink,
  LanguageSwitcher,
} from "~/lib/domains/language/types";
import { matchLocaleLoose } from "~/lib/domains/language/normalization/locale-matcher";
import { normalizeLocaleCode } from "~/lib/domains/language/normalization/locale-normalizer";

interface UrlSwitcherOptions {
  probes: DetectionProbeResult[];
  url?: string;
  windowRef?: Window;
  preferAlternates?: boolean;
}

function getAlternates(probes: DetectionProbeResult[]): LanguageAlternateLink[] {
  return (probes.find((probe) => probe.detector === "hreflang")?.metadata?.alternates ??
    []) as LanguageAlternateLink[];
}

function getUrlSegmentMetadata(
  probes: DetectionProbeResult[],
): { segmentIndex: number; matchedSegment: string } | null {
  const metadata = probes.find((probe) => probe.detector === "locale-url")?.metadata as
    | { segmentIndex?: number; matchedSegment?: string }
    | undefined;

  if (typeof metadata?.segmentIndex !== "number" || !metadata.matchedSegment) {
    return null;
  }

  return {
    segmentIndex: metadata.segmentIndex,
    matchedSegment: metadata.matchedSegment,
  };
}

export class UrlSwitcher implements LanguageSwitcher {
  private readonly url: string;
  private readonly probes: DetectionProbeResult[];
  private readonly windowRef: Window;
  private readonly preferAlternates: boolean;

  constructor(options: UrlSwitcherOptions) {
    this.url = options.url ?? window.location.href;
    this.probes = options.probes;
    this.windowRef = options.windowRef ?? window;
    this.preferAlternates = options.preferAlternates ?? false;
  }

  resolveTargetUrl(lang: string): string | undefined {
    const targetLocale = normalizeLocaleCode(lang);
    if (!targetLocale) {
      return undefined;
    }

    const alternates = getAlternates(this.probes);
    if (this.preferAlternates && alternates.length > 0) {
      const alternateCode = matchLocaleLoose(
        targetLocale,
        alternates.map((alternate) => alternate.code),
      );
      const targetAlternate = alternates.find((alternate) => alternate.code === alternateCode);
      if (targetAlternate?.href) {
        return targetAlternate.href;
      }
    }

    const segmentMetadata = getUrlSegmentMetadata(this.probes);
    if (!segmentMetadata) {
      return undefined;
    }

    const parsed = new URL(this.url);
    const segments = parsed.pathname.split("/").filter(Boolean);

    if (segmentMetadata.segmentIndex >= segments.length) {
      return undefined;
    }

    segments[segmentMetadata.segmentIndex] = targetLocale;
    parsed.pathname = `/${segments.join("/")}`;
    return parsed.toString();
  }

  canSwitchTo(lang: string): boolean {
    return Boolean(this.resolveTargetUrl(lang));
  }

  async switchTo(lang: string): Promise<void> {
    const targetUrl = this.resolveTargetUrl(lang);
    if (!targetUrl) {
      throw new Error(`Unsupported URL switch target: ${lang}`);
    }

    this.windowRef.location.assign(targetUrl);
  }
}

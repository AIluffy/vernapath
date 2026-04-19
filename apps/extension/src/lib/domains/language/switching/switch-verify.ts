import type {
  LanguageSnapshot,
  SiteLanguageCapability,
  SwitchVerificationResult,
} from "~/lib/domains/language/types";
import { clamp } from "~/utils";
import { detectLocaleFromQuery } from "~/lib/domains/language/detection/locale-query";
import { detectLocaleFromUrl } from "~/lib/domains/language/detection/locale-url";
import {
  inferLanguageFromText,
  sampleVisibleText,
} from "~/lib/domains/language/detection/text-sampling";
import {
  areLocalesEquivalent,
  matchLocaleLoose,
} from "~/lib/domains/language/normalization/locale-matcher";

interface VerifyLanguageSwitchOptions {
  before: LanguageSnapshot;
  targetLanguage: string;
  capability: SiteLanguageCapability;
  after?: Partial<LanguageSnapshot>;
  documentRef?: Document;
  timeoutMs?: number;
  navigationTriggered?: boolean;
}

export function captureLanguageSnapshot(
  documentRef: Document = document,
  url = window.location.href,
): LanguageSnapshot {
  return {
    url,
    documentLang: documentRef.documentElement.lang || undefined,
    sampledLanguage: inferLanguageFromText(sampleVisibleText(documentRef.body)),
  };
}

function getLocaleSignalFromUrl(url: string): string | undefined {
  return detectLocaleFromUrl(url).languages[0] ?? detectLocaleFromQuery(url).languages[0];
}

export function verifyLanguageSwitch({
  before,
  targetLanguage,
  capability,
  after,
  documentRef = document,
  navigationTriggered = false,
}: VerifyLanguageSwitchOptions): SwitchVerificationResult {
  const finalSnapshot: LanguageSnapshot = {
    url: after?.url ?? window.location.href,
    documentLang: after?.documentLang ?? (documentRef.documentElement.lang || undefined),
    sampledLanguage:
      after?.sampledLanguage ?? inferLanguageFromText(sampleVisibleText(documentRef.body)),
  };

  const urlSignal = getLocaleSignalFromUrl(finalSnapshot.url);
  const urlMatched = Boolean(matchLocaleLoose(targetLanguage, [urlSignal ?? ""]));
  const documentLangMatched = areLocalesEquivalent(finalSnapshot.documentLang, targetLanguage);
  const textSignalChanged =
    Boolean(finalSnapshot.sampledLanguage) &&
    !areLocalesEquivalent(before.sampledLanguage, finalSnapshot.sampledLanguage) &&
    areLocalesEquivalent(finalSnapshot.sampledLanguage, targetLanguage);

  const signalCount = Number(urlMatched) + Number(documentLangMatched) + Number(textSignalChanged);
  let status: SwitchVerificationResult["status"] = "failed";

  if (signalCount >= 2) {
    status = "success";
  } else if (navigationTriggered && urlMatched) {
    status = "partial";
  } else if (capability.supportedLanguages.length === 0) {
    status = "unsupported";
  }

  return {
    status,
    urlMatched,
    documentLangMatched,
    textSignalChanged,
    targetLanguage,
    finalLanguage:
      finalSnapshot.documentLang ?? finalSnapshot.sampledLanguage ?? capability.pageLang,
    confidence: clamp(signalCount / 3),
  };
}

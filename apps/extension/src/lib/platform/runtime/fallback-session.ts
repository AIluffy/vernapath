import {
  getTabSessionState,
  updateTabSessionState,
  type TabRuntimeSessionState,
} from "~/lib/platform/runtime/session-state";
import type { SiteLanguageCapability } from "~/lib/domains/language/types";

interface FallbackSessionTarget {
  tabId: number;
  url?: string;
  title?: string;
}

function normalizeDocumentUrl(url: string | undefined): string | null {
  if (!url) {
    return null;
  }

  try {
    const parsedUrl = new URL(url);
    parsedUrl.hash = "";
    return parsedUrl.toString();
  } catch {
    return url;
  }
}

function isSameSessionUrl(session: TabRuntimeSessionState, url?: string): boolean {
  const sessionUrl = normalizeDocumentUrl(session.url);
  const currentUrl = normalizeDocumentUrl(url);

  if (!sessionUrl || !currentUrl) {
    return true;
  }

  return sessionUrl === currentUrl;
}

function normalizeFallbackSourceLanguage(sourceLanguage: string | undefined): string | null {
  const normalized = sourceLanguage?.trim();
  return normalized && normalized !== "auto" ? normalized : null;
}

function resolveFallbackSourceLanguage(session: TabRuntimeSessionState): string | null {
  return normalizeFallbackSourceLanguage(
    session.fallbackTranslationSourceLanguage ?? session.latestRouteTrace?.requestedSourceLanguage,
  );
}

export function getTranslatedFallbackCapability(
  session: TabRuntimeSessionState | null | undefined,
  url?: string,
): SiteLanguageCapability | null {
  if (
    !session ||
    session.fallbackTranslationState !== "translated" ||
    !isSameSessionUrl(session, url)
  ) {
    return null;
  }

  if (session.preFallbackCapability) {
    return session.preFallbackCapability;
  }

  const sourceLanguage = resolveFallbackSourceLanguage(session);
  if (sourceLanguage && session.lastCapability) {
    return {
      ...session.lastCapability,
      pageLang: sourceLanguage,
    };
  }

  return session.lastCapability ?? null;
}

export function getSameTargetFallbackCapability(
  session: TabRuntimeSessionState | null | undefined,
  targetLanguage: string,
  url?: string,
): SiteLanguageCapability | null {
  const capability = getTranslatedFallbackCapability(session, url);
  if (!session || !capability || session.fallbackTranslationTarget !== targetLanguage) {
    return null;
  }

  return capability;
}

export async function getSameTargetFallbackCapabilityForTab(
  target: FallbackSessionTarget,
  targetLanguage: string,
): Promise<SiteLanguageCapability | null> {
  return getSameTargetFallbackCapability(
    await getTabSessionState(target.tabId),
    targetLanguage,
    target.url,
  );
}

export async function clearFallbackTranslationSnapshot(
  target: FallbackSessionTarget,
): Promise<TabRuntimeSessionState | null> {
  const session = await getTabSessionState(target.tabId);
  if (!session || session.fallbackTranslationState !== "translated") {
    return session;
  }

  return updateTabSessionState(target.tabId, {
    url: target.url ?? session.url,
    title: target.title ?? session.title,
    lastCapability: undefined,
    lastCapabilityAt: undefined,
    activeProvider: undefined,
    providerSelectionReason: undefined,
    uiStatus: "idle",
    fallbackTranslationState: "idle",
    fallbackTranslationTarget: undefined,
    fallbackTranslationSourceLanguage: undefined,
    preFallbackCapability: undefined,
    preFallbackCapabilityAt: undefined,
  });
}

import type { LanguageResolvePayload } from "~/lib/platform/messaging/protocol";
import { sendTabMessage } from "~/lib/platform/messaging/rpc";
import { getTabSessionState } from "~/lib/platform/runtime/session-state";
import { getTranslatedFallbackCapability } from "~/lib/platform/runtime/fallback-session";
import {
  DEFAULT_FALLBACK_LANGUAGE_CODES,
  resolveLanguageEntries,
} from "~/lib/domains/language/orchestrator";
import {
  updateTargetTabSession,
  type TargetTabContext,
} from "~/lib/platform/messaging/session-notifier";

export interface ResolveLanguageForTabOptions {
  forceFresh?: boolean;
  useRecipeCache?: boolean;
  suppressPersistence?: boolean;
  persistSession?: boolean;
}

export async function resolveLanguageForTab(
  target: TargetTabContext,
  options: ResolveLanguageForTabOptions = {},
): Promise<LanguageResolvePayload> {
  const existingSession = await getTabSessionState(target.tabId);
  const translatedFallbackCapability = getTranslatedFallbackCapability(existingSession, target.url);
  if (!options.suppressPersistence && translatedFallbackCapability) {
    if (!existingSession?.preFallbackCapability && options.persistSession !== false) {
      const timestamp = new Date().toISOString();
      await updateTargetTabSession(target, {
        lastCapability: translatedFallbackCapability,
        lastCapabilityAt: existingSession?.lastCapabilityAt ?? timestamp,
        preFallbackCapability: translatedFallbackCapability,
        preFallbackCapabilityAt:
          existingSession?.preFallbackCapabilityAt ??
          existingSession?.lastSwitchAt ??
          existingSession?.lastCapabilityAt ??
          timestamp,
      });
    }

    return {
      capability: translatedFallbackCapability,
      entries: resolveLanguageEntries(translatedFallbackCapability, [
        ...DEFAULT_FALLBACK_LANGUAGE_CODES,
      ]),
    };
  }

  const response = await sendTabMessage(target.tabId, {
    type: "language.resolve.local",
    payload: {
      ...options,
      tabId: target.tabId,
    },
  });

  if (!response.ok) {
    throw new Error(response.error);
  }

  const data = response.data as LanguageResolvePayload;
  if (options.persistSession !== false) {
    await updateTargetTabSession(target, {
      lastCapability: data.capability,
      lastCapabilityAt: new Date().toISOString(),
      uiStatus: "idle",
    });
  }

  return data;
}

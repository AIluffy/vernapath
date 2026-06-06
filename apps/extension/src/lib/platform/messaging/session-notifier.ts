import type { LanguageStatusMessage } from "~/lib/platform/messaging/protocol";
import { createLanguageStatusMessage, sendTabMessage } from "~/lib/platform/messaging/rpc";
import {
  getTabSessionState,
  updateTabSessionState,
  type TabRuntimeSessionState,
} from "~/lib/platform/runtime/session-state";
import { createRestoreStartedTrace } from "~/lib/domains/translation/route-trace";
import { recordLatestRouteTrace } from "~/lib/support/shared/metrics";
import { createLogger } from "~/lib/support/shared/logger";

const logger = createLogger("tab-session-notifier");

export interface TargetTabContext {
  tabId: number;
  url?: string;
  title?: string;
}

export async function notifyStatus(
  target: TargetTabContext,
  payload: LanguageStatusMessage["payload"],
): Promise<void> {
  await Promise.all([
    notifyTargetTab(target, payload),
    updateTargetTabSession(target, { lastLanguageStatus: payload }),
  ]);
}

async function notifyTargetTab(
  target: TargetTabContext,
  payload: LanguageStatusMessage["payload"],
): Promise<void> {
  try {
    await sendTabMessage(target.tabId, createLanguageStatusMessage(payload));
  } catch (error: unknown) {
    logger.warn("Failed to notify tab status", {
      error,
      tabId: target.tabId,
      payload,
    });
  }
}

export async function updateTargetTabSession(
  target: TargetTabContext,
  patch: Partial<TabRuntimeSessionState>,
): Promise<TabRuntimeSessionState> {
  return updateTabSessionState(target.tabId, {
    url: target.url,
    title: target.title,
    ...patch,
  });
}

export async function notifyStatusAndUpdateSession(
  target: TargetTabContext,
  payload: LanguageStatusMessage["payload"],
  patch: Partial<TabRuntimeSessionState>,
): Promise<void> {
  await Promise.all([
    notifyTargetTab(target, payload),
    updateTargetTabSession(target, {
      ...patch,
      lastLanguageStatus: payload,
    }),
  ]);
}

export function recordSessionRouteTrace(
  latestRouteTrace: TabRuntimeSessionState["latestRouteTrace"] | undefined,
): void {
  if (latestRouteTrace) {
    recordLatestRouteTrace(latestRouteTrace);
  }
}

export async function markFallbackTranslationRestoring(target: TargetTabContext): Promise<boolean> {
  const existingState = await getTabSessionState(target.tabId);
  if (existingState?.fallbackTranslationState !== "translated") {
    return false;
  }

  const latestRouteTrace = createRestoreStartedTrace(existingState.latestRouteTrace);
  await updateTargetTabSession(target, {
    fallbackTranslationState: "restoring",
    latestRouteTrace,
  });
  recordSessionRouteTrace(latestRouteTrace);

  return true;
}

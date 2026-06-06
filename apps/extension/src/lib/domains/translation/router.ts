import { createLogger } from "~/lib/support/shared/logger";
import {
  getPassiveTranslationProviderStatus,
  getTranslationProviderEnabled,
} from "~/lib/domains/translation/provider-status";
import type { TranslationProviderId } from "~/lib/domains/translation/providers/registry";
import type { TranslationRequest } from "~/lib/domains/translation/types";
import {
  buildResolvedProviderContext,
  inspectProviderRouteById,
} from "~/lib/domains/translation/route-evaluation";
import {
  createRouteFailureMessage,
  getActiveProviderSelectionReason,
  resolveActiveTranslationProvider,
} from "~/lib/domains/translation/route-policy";
import type {
  TranslationRouteDecision,
  TranslationRouteInspection,
  TranslationRouterContext,
} from "~/lib/domains/translation/router-types";
export { clearTranslationRouteInspectionCache } from "~/lib/domains/translation/route-cache";
export { resolveNativeFirstRoute } from "~/lib/domains/translation/route-policy";
export type {
  TranslationRouteDecision,
  TranslationRouteInspection,
  TranslationRouterContext,
} from "~/lib/domains/translation/router-types";

const logger = createLogger("translation-router");

export async function inspectTranslationProviderCandidate(
  providerId: TranslationProviderId,
  input: TranslationRequest,
  context?: TranslationRouterContext,
): Promise<TranslationRouteInspection> {
  const { settings, providerContext } = await buildResolvedProviderContext(input, context);

  return inspectProviderRouteById(
    providerId,
    input,
    settings,
    providerContext,
    getActiveProviderSelectionReason(providerId, settings),
  );
}

export async function inspectTranslationProviderRoute(
  input: TranslationRequest,
  context?: TranslationRouterContext,
): Promise<TranslationRouteInspection> {
  const { settings, providerContext } = await buildResolvedProviderContext(input, context);
  const activeProviderId = resolveActiveTranslationProvider(settings, context);
  if (!activeProviderId) {
    return {
      attempts: [],
    };
  }

  return inspectProviderRouteById(
    activeProviderId,
    input,
    settings,
    providerContext,
    getActiveProviderSelectionReason(activeProviderId, settings),
  );
}

export async function resolveTranslationProviderRoute(
  input: TranslationRequest,
  context?: TranslationRouterContext,
): Promise<TranslationRouteDecision> {
  const inspection = await inspectTranslationProviderRoute(input, context);
  if (inspection.decision) {
    return inspection.decision;
  }

  throw new Error(
    createRouteFailureMessage(
      "The active translation provider is not ready or compatible with the requested language pair.",
      inspection,
    ),
  );
}

export async function getActiveTranslationProviderStatuses(
  context?: TranslationRouterContext,
): Promise<
  Array<{
    providerId: TranslationProviderId;
    available: boolean;
  }>
> {
  const routeInput = {
    sourceLanguage: context?.sourceLanguage,
    targetLanguage: context?.targetLanguage ?? "en",
  };
  const { settings, currentMode, providerContext } = await buildResolvedProviderContext(
    routeInput,
    context,
  );
  const activeProviderId = resolveActiveTranslationProvider(settings, context);
  const providerIds = activeProviderId ? [activeProviderId] : [];

  const statusResults = await Promise.allSettled(
    providerIds.map(async (providerId) => {
      const status = await getPassiveTranslationProviderStatus(providerId, settings, {
        ...providerContext,
        currentMode,
        enabled: getTranslationProviderEnabled(providerId, settings),
      });
      return {
        providerId,
        available: status.available,
      };
    }),
  );

  return statusResults.map((result, index) => {
    const providerId = providerIds[index]!;
    if (result.status === "fulfilled") {
      return result.value;
    }

    logger.warn("Active translation provider status check failed", {
      providerId,
      error: result.reason instanceof Error ? result.reason.message : String(result.reason),
    });

    return {
      providerId,
      available: false,
    };
  });
}

export const getFallbackProviderStatuses = getActiveTranslationProviderStatuses;

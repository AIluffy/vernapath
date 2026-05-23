import { createLogger } from "~/lib/support/shared/logger";
import {
  getPassiveTranslationProviderStatus,
  getTranslationProviderEnabled,
} from "~/lib/domains/translation/provider-status";
import type { TranslationProviderId } from "~/lib/domains/translation/providers/base";
import type { TranslationRequest } from "~/lib/domains/translation/types";
import {
  buildResolvedProviderContext,
  inspectProviderRouteById,
} from "~/lib/domains/translation/route-evaluation";
import {
  createRouteFailureMessage,
  getAutoFallbackSelectionReason,
  getStrictSelectionReason,
  resolveAutoFallbackProviderIds,
  resolveSelectedFallbackProvider,
} from "~/lib/domains/translation/route-policy";
import type {
  ProviderAttemptTrace,
  TranslationRouteDecision,
  TranslationRouteInspection,
  TranslationRouterContext,
} from "~/lib/domains/translation/router-types";
export { clearTranslationRouteInspectionCache } from "~/lib/domains/translation/route-cache";
export {
  resolveNativeFirstRoute,
  resolveSelectedFallbackProvider,
} from "~/lib/domains/translation/route-policy";
export type { NativeFirstRouteDecision } from "~/lib/domains/translation/route-policy";
export type {
  ProviderAttemptTrace,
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
    "strict-selected-provider",
    getStrictSelectionReason(providerId, settings),
  );
}

export async function inspectTranslationProviderRoute(
  input: TranslationRequest,
  context?: TranslationRouterContext,
): Promise<TranslationRouteInspection> {
  const { settings, providerContext } = await buildResolvedProviderContext(input, context);
  const selectedProviderId = resolveSelectedFallbackProvider(settings, context);
  if (!selectedProviderId) {
    return {
      attempts: [],
    };
  }

  return inspectProviderRouteById(
    selectedProviderId,
    input,
    settings,
    providerContext,
    "strict-selected-provider",
    getStrictSelectionReason(selectedProviderId, settings),
  );
}

export async function inspectAutoFallbackTranslationProviderRoute(
  input: TranslationRequest,
  context?: TranslationRouterContext,
): Promise<TranslationRouteInspection> {
  const { settings, providerContext } = await buildResolvedProviderContext(input, context);
  const providerIds = resolveAutoFallbackProviderIds(settings, context);
  const attempts: ProviderAttemptTrace[] = [];

  for (const providerId of providerIds) {
    const inspection = await inspectProviderRouteById(
      providerId,
      input,
      settings,
      providerContext,
      "auto-fallback",
      getAutoFallbackSelectionReason(providerId),
    );
    attempts.push(...inspection.attempts);
    if (inspection.decision) {
      return {
        attempts,
        decision: {
          ...inspection.decision,
          attempts,
        },
      };
    }
  }

  return {
    attempts,
  };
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
      "The selected fallback provider is not ready or compatible with the requested language pair.",
      inspection,
    ),
  );
}

export async function resolveAutoFallbackTranslationProviderRoute(
  input: TranslationRequest,
  context?: TranslationRouterContext,
): Promise<TranslationRouteDecision> {
  const inspection = await inspectAutoFallbackTranslationProviderRoute(input, context);
  if (inspection.decision) {
    return inspection.decision;
  }

  throw new Error(
    createRouteFailureMessage(
      "No provider in the explicit auto-fallback route is ready or compatible with the requested language pair.",
      inspection,
    ),
  );
}

export async function getFallbackProvider(
  context?: TranslationRouterContext,
): Promise<TranslationProviderId> {
  const routeInput = {
    sourceLanguage: context?.sourceLanguage,
    targetLanguage: context?.targetLanguage ?? "en",
  };
  const { settings } = await buildResolvedProviderContext(routeInput, context);
  const resolver =
    settings.fallbackTranslation.mode === "auto-fallback"
      ? resolveAutoFallbackTranslationProviderRoute
      : resolveTranslationProviderRoute;

  return (
    await resolver(routeInput, {
      ...context,
      settings,
    })
  ).providerId;
}

export async function getFallbackProviderStatuses(context?: TranslationRouterContext): Promise<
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
  const providerIds =
    settings.fallbackTranslation.mode === "auto-fallback"
      ? resolveAutoFallbackProviderIds(settings, context)
      : resolveSelectedFallbackProvider(settings, context)
        ? [resolveSelectedFallbackProvider(settings, context)!]
        : [];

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

    logger.warn("Fallback provider status check failed", {
      providerId,
      error: result.reason instanceof Error ? result.reason.message : String(result.reason),
    });

    return {
      providerId,
      available: false,
    };
  });
}

export async function getTranslationProvider(
  context?: TranslationRouterContext,
): Promise<TranslationProviderId> {
  return getFallbackProvider(context);
}

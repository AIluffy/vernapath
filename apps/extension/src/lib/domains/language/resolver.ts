import type { SiteLanguageCapability } from "~/lib/domains/language/types";
import { getCapabilityCacheSnapshot } from "~/lib/domains/language/capability-cache";
import {
  getResolvedRuntimePolicy,
  getSettings,
  type ExtensionSettings,
} from "~/lib/platform/storage/settings";
import { resolveRuntimePolicy, type ResolvedRuntimePolicy } from "~/lib/domains/settings/index";
import { inferLanguageCapabilityWithLlm } from "~/lib/domains/language/inference/llm-detector";
import {
  hydrateCapabilityFromRecipeCache,
  persistResolvedCapability,
  readCachedCapability,
  type CapabilityPersistencePolicy,
} from "~/lib/domains/language/capability-persistence";
import { deriveCapabilityFromProbes } from "~/lib/domains/language/capability-derivation";
import { collectDetectionProbes } from "~/lib/domains/language/probe-collection";
import {
  createLlmProbe,
  decideLlmEscalation,
  reconcileCapabilityWithLlm,
} from "~/lib/domains/language/llm-escalation";
import { createLogger } from "~/lib/support/shared/logger";
import { getTabSessionState } from "~/lib/platform/runtime/session-state";
import {
  incrementMetric,
  recordDetectorSummary,
  recordDuration,
} from "~/lib/support/shared/metrics";
import { getDebugDetectionProviderIds, type DebugActionId } from "~/lib/support/debug/actions";
export { collectDetectionProbes } from "~/lib/domains/language/probe-collection";

const logger = createLogger("language-resolver");
const inFlightCapabilityResolves = new Map<string, Promise<SiteLanguageCapability>>();

export interface ResolverOptions {
  tabId?: number;
  useRecipeCache?: boolean;
  settings?: ExtensionSettings;
  forceFresh?: boolean;
  suppressPersistence?: boolean;
  debugAllowedActions?: DebugActionId[];
}

function isRecipeSiteDisabledByPolicy(url: string, policy: ResolvedRuntimePolicy): boolean {
  try {
    const host = new URL(url).host;
    return policy.translation.disabledRecipeHosts.includes(host);
  } catch {
    return false;
  }
}

export async function resolveSiteLanguageCapability(
  documentRef: Document = document,
  url = window.location.href,
  options: ResolverOptions | boolean = true,
): Promise<SiteLanguageCapability> {
  const forceFresh = typeof options === "object" ? Boolean(options.forceFresh) : false;
  const shouldReuseInFlight = !forceFresh;
  const existingResolve = shouldReuseInFlight ? inFlightCapabilityResolves.get(url) : undefined;
  if (existingResolve) {
    incrementMetric("resolver.inflight.reused", 1);
    return existingResolve;
  }

  const resolveTask = (async (): Promise<SiteLanguageCapability> => {
    const startedAt = performance.now();
    const settings =
      typeof options === "object" && options.settings ? options.settings : await getSettings();
    const policy =
      typeof options === "object" && options.settings
        ? resolveRuntimePolicy(settings)
        : await getResolvedRuntimePolicy();
    const suppressPersistence =
      typeof options === "object" ? Boolean(options.suppressPersistence) : false;
    const debugAllowedActions =
      typeof options === "object" ? options.debugAllowedActions : undefined;
    const allowedDetectionProviderIds =
      debugAllowedActions !== undefined
        ? getDebugDetectionProviderIds(debugAllowedActions)
        : undefined;
    const useRecipeCache = suppressPersistence
      ? false
      : typeof options === "boolean"
        ? options
        : (options.useRecipeCache ?? policy.translation.recipeCacheEnabled);
    const cacheEnabled = suppressPersistence ? false : policy.diagnostics.cacheEnabled;
    const recipeCacheAllowed =
      !forceFresh && useRecipeCache && !isRecipeSiteDisabledByPolicy(url, policy);
    const persistencePolicy: CapabilityPersistencePolicy = {
      cacheEnabled,
      recipeCacheAllowed,
      recipeCacheEnabled: policy.translation.recipeCacheEnabled,
      recipeCacheTtlHours: policy.translation.recipeCacheTtlHours,
      minConfidenceForSkippingLlm: policy.translation.minConfidenceForSkippingLlm,
    };

    const sessionState =
      typeof options === "object" && typeof options.tabId === "number"
        ? await getTabSessionState(options.tabId)
        : null;
    if (
      !suppressPersistence &&
      !forceFresh &&
      cacheEnabled &&
      sessionState?.lastCapability &&
      sessionState.url === url &&
      sessionState.lastCapabilityAt &&
      Date.now() - new Date(sessionState.lastCapabilityAt).getTime() < 20_000
    ) {
      incrementMetric("cache.session.hit", 1);
      recordDuration("capability.resolve.duration", performance.now() - startedAt);
      return sessionState.lastCapability;
    }
    incrementMetric("cache.session.miss", 1);

    const recipeCapability = recipeCacheAllowed
      ? await hydrateCapabilityFromRecipeCache(url, persistencePolicy)
      : null;
    if (recipeCapability) {
      logger.info("Resolved capability from recipe cache", {
        url,
        confidence: recipeCapability.confidence,
      });
      recordDuration("capability.resolve.duration", performance.now() - startedAt);
      return recipeCapability;
    }

    const probes = collectDetectionProbes(url, documentRef, null);
    recordDetectorSummary(probes);
    const cachedCapability = readCachedCapability(url, cacheEnabled, forceFresh);
    const heuristicCapability = deriveCapabilityFromProbes(probes, cachedCapability);

    if (debugAllowedActions !== undefined && allowedDetectionProviderIds?.length === 0) {
      const capability: SiteLanguageCapability = {
        ...heuristicCapability,
        evidence: [
          ...(heuristicCapability.evidence ?? []),
          "LLM detection disabled by debug whitelist.",
        ],
      };

      logger.info("LLM detection skipped by debug whitelist", {
        url,
      });
      recordDuration("capability.resolve.duration", performance.now() - startedAt);
      return capability;
    }

    const escalationDecision = decideLlmEscalation(probes, heuristicCapability, {
      enabled: policy.translation.llmRecipeAssistEnabled,
      minConfidenceForSkippingLlm: policy.translation.minConfidenceForSkippingLlm,
    });

    if (!escalationDecision.shouldEscalate) {
      await persistResolvedCapability({
        url,
        capability: heuristicCapability,
        probes,
        policy: persistencePolicy,
        recipeSource: "heuristic",
      });

      logger.debug("Resolved capability from heuristic detectors", {
        url,
        confidence: heuristicCapability.confidence,
        switchMode: heuristicCapability.switchMode,
        reason: escalationDecision.reason,
      });
      recordDuration("capability.resolve.duration", performance.now() - startedAt);
      return heuristicCapability;
    }

    incrementMetric("llm.assist.invoked", 1);
    const llmResult = await inferLanguageCapabilityWithLlm({
      settings,
      url,
      documentRef,
      probes,
      capability: heuristicCapability,
      allowedProviderIds: allowedDetectionProviderIds,
    });

    if (!llmResult.enabled || !llmResult.output) {
      const capability: SiteLanguageCapability = {
        ...heuristicCapability,
        evidence: [
          ...(heuristicCapability.evidence ?? []),
          escalationDecision.reason,
          llmResult.reason,
        ],
      };

      await persistResolvedCapability({
        url,
        capability,
        probes,
        policy: persistencePolicy,
        recipeSource: "heuristic",
      });

      logger.info("LLM assist skipped or unavailable; heuristic capability retained", {
        url,
        reason: llmResult.reason,
      });
      recordDuration("capability.resolve.duration", performance.now() - startedAt);
      return capability;
    }

    const llmProbe = createLlmProbe(llmResult.output);
    const reconciledCapability = reconcileCapabilityWithLlm(
      {
        ...heuristicCapability,
        evidence: [
          ...(heuristicCapability.evidence ?? []),
          escalationDecision.reason,
          llmResult.reason,
        ],
      },
      llmResult.output,
    );
    const probeSet = llmProbe ? [...probes, llmProbe] : probes;

    await persistResolvedCapability({
      url,
      capability: reconciledCapability,
      probes: probeSet,
      policy: persistencePolicy,
      llmOutput: llmResult.output,
    });

    logger.info("Resolved capability with heuristic and LLM assist", {
      url,
      confidence: reconciledCapability.confidence,
    });
    void getCapabilityCacheSnapshot();
    recordDuration("capability.resolve.duration", performance.now() - startedAt);
    return reconciledCapability;
  })();

  if (shouldReuseInFlight) {
    inFlightCapabilityResolves.set(url, resolveTask);
  }

  try {
    return await resolveTask;
  } finally {
    if (shouldReuseInFlight) {
      inFlightCapabilityResolves.delete(url);
    }
  }
}

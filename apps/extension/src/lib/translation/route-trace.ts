import type { LatestRouteTrace, TranslationResult } from "~/lib/translation/types";

function cloneAttempt(trace: LatestRouteTrace["attempts"][number]) {
  return { ...trace };
}

export function cloneLatestRouteTrace(
  trace: LatestRouteTrace | undefined | null,
): LatestRouteTrace | undefined {
  if (!trace) {
    return undefined;
  }

  return {
    ...trace,
    attempts: trace.attempts.map(cloneAttempt),
  };
}

export function updateLatestRouteTrace(
  trace: LatestRouteTrace | undefined | null,
  patch: Partial<LatestRouteTrace>,
): LatestRouteTrace | undefined {
  const base = cloneLatestRouteTrace(trace);
  if (!base && !patch.requestedTargetLanguage) {
    return undefined;
  }

  return {
    requestedTargetLanguage: patch.requestedTargetLanguage ?? base?.requestedTargetLanguage ?? "en",
    attempts: patch.attempts?.map(cloneAttempt) ?? base?.attempts ?? [],
    outcome: patch.outcome ?? base?.outcome ?? "route-selected",
    updatedAt: new Date().toISOString(),
    ...base,
    ...patch,
  };
}

export function createNativeRouteTrace(input: {
  targetLanguage: string;
  outcome: Extract<LatestRouteTrace["outcome"], "native-success" | "native-failed">;
  detail: string;
}): LatestRouteTrace {
  return {
    requestedTargetLanguage: input.targetLanguage,
    selectedProvider: "native-site-switch",
    selectionReason: input.detail,
    attempts: [],
    outcome: input.outcome,
    domTranslationState: "idle",
    detail: input.detail,
    updatedAt: new Date().toISOString(),
  };
}

export function createRestoreStartedTrace(
  trace: LatestRouteTrace | undefined | null,
  detail = "Restoring the previous fallback translation before applying a new route.",
): LatestRouteTrace | undefined {
  return updateLatestRouteTrace(trace, {
    outcome: "restore-started",
    domTranslationState: "restoring",
    detail,
  });
}

export function createRestoreResultTrace(
  trace: LatestRouteTrace | undefined | null,
  restored: boolean,
): LatestRouteTrace | undefined {
  if (!trace) {
    return undefined;
  }

  return updateLatestRouteTrace(trace, {
    outcome: restored ? "restore-success" : "restore-skipped",
    domTranslationState: "idle",
    detail: restored
      ? "Fallback translation restored to original content."
      : "No active fallback translation session was available to restore.",
  });
}

export function getTranslationResultSelectionReason(
  translationResult?: Pick<TranslationResult, "selectionReason" | "attemptedProviders"> | null,
): string | undefined {
  if (translationResult?.selectionReason) {
    return translationResult.selectionReason;
  }

  const fallbackSelection = translationResult?.attemptedProviders?.find(
    (attempt) => attempt.reasonCode === "fallback-selected",
  );
  if (fallbackSelection) {
    return `${fallbackSelection.providerId}: ${fallbackSelection.reason}`;
  }

  const selectedAttempt = translationResult?.attemptedProviders?.find(
    (attempt) => attempt.reasonCode === "selected",
  );
  if (selectedAttempt) {
    return `${selectedAttempt.providerId}: ${selectedAttempt.reason}`;
  }

  return translationResult?.attemptedProviders?.[0]?.reason;
}

export function summarizeLatestRouteTrace(trace: LatestRouteTrace | undefined | null): string {
  if (!trace) {
    return "No provider decision has been recorded for this page yet.";
  }

  const providerLabel = trace.selectedProvider
    ? trace.selectedProvider.replace(/-/g, " ")
    : "no provider";
  const transportDetail = trace.selectedTransport ? ` over ${trace.selectedTransport}` : "";
  const outcomeDetail = trace.detail ? ` ${trace.detail}` : "";
  const cacheDetail =
    typeof trace.cacheHits === "number" || typeof trace.cacheMisses === "number"
      ? ` Cache ${trace.cacheHits ?? 0} hit / ${trace.cacheMisses ?? 0} miss.`
      : "";

  return `${providerLabel}${transportDetail}. ${trace.selectionReason ?? "No selection reason recorded."}${outcomeDetail}${cacheDetail}`;
}

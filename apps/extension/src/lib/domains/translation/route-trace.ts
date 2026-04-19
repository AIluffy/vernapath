import type { LatestRouteTrace, TranslationResult } from "~/lib/domains/translation/types";

export interface RouteAttemptSummary {
  providerId: string;
  providerLabel: string;
  reasonCode: string;
  humanReadable: string;
  supportingDetail?: string;
}

export interface RouteTraceSummary {
  latestRoute: string;
  mainExplanation: string;
  selectedProvider?: string;
  selectionReason?: string;
  primaryFailureReason?: string;
  failureReason?: string;
  supportingDetail?: string;
  attempts: RouteAttemptSummary[];
}

function toFriendlyProviderLabel(providerId: string | undefined): string | undefined {
  if (!providerId) {
    return undefined;
  }

  const knownLabels: Record<string, string> = {
    "native-site-switch": "Native Site Switch",
    "browser-built-in-translation": "Browser Built-in Translation",
    gateway: "AI Gateway",
    lmstudio: "LM Studio",
    webllm: "WebLLM",
    "wasm-nmt": "WASM NMT",
    ollama: "Ollama",
  };

  return (
    knownLabels[providerId] ??
    providerId
      .split("-")
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(" ")
  );
}

function normalizeReasonCode(reasonCode: string | undefined): string {
  if (!reasonCode) {
    return "informational";
  }

  if (reasonCode === "blocked-by-policy") {
    return "blocked-by-policy";
  }

  if (reasonCode === "blocked-by-transport") {
    return "blocked-by-transport";
  }

  if (reasonCode === "setup-required") {
    return "setup-required";
  }

  if (reasonCode === "selected" || reasonCode === "fallback-selected") {
    return "selected";
  }

  if (reasonCode === "failed") {
    return "degraded";
  }

  return reasonCode;
}

function buildAttemptSentence(providerLabel: string, reasonCode: string, reason: string): string {
  if (reasonCode === "blocked-by-policy") {
    return `${providerLabel} was blocked by policy, so the route skipped it.`;
  }

  if (reasonCode === "blocked-by-transport") {
    return `${providerLabel} was blocked by transport, so the route skipped it.`;
  }

  if (reasonCode === "setup-required") {
    return `${providerLabel} is setup required before it can join this route.`;
  }

  if (reasonCode === "unsupported") {
    return `${providerLabel} was unsupported here, so the route skipped it.`;
  }

  if (reasonCode === "degraded") {
    return `${providerLabel} degraded during routing, so fallback moved on.`;
  }

  if (reasonCode === "selected") {
    return `${providerLabel} won this route.`;
  }

  return `${providerLabel}: ${reason}`;
}

function buildOperationalDetail(trace: LatestRouteTrace): string[] {
  const detail: string[] = [];

  if ((trace.cacheHits ?? 0) > 0) {
    detail.push(`${trace.cacheHits} cache hit${trace.cacheHits === 1 ? "" : "s"}`);
  }

  if (trace.executionMode === "provider-batch") {
    detail.push("provider batch execution");
  }

  if (trace.executionHost) {
    detail.push(`${trace.executionHost} host`);
  }

  if (trace.outcome.startsWith("restore-")) {
    detail.push("restore flow");
  }

  return detail;
}

export function buildPageRouteExplanation(
  trace: LatestRouteTrace | undefined | null,
): RouteTraceSummary {
  if (!trace) {
    return {
      latestRoute: "No provider decision has been recorded for this page yet.",
      mainExplanation: "No provider decision has been recorded for this page yet.",
      attempts: [],
    };
  }

  const selectedProvider = toFriendlyProviderLabel(trace.selectedProvider);
  const attempts = trace.attempts.map((attempt) => {
    const providerLabel = toFriendlyProviderLabel(attempt.providerId) ?? attempt.providerId;
    const reasonCode = normalizeReasonCode(attempt.reasonCode);
    const supportingParts = [];

    if (attempt.transport) {
      supportingParts.push(`Transport ${attempt.transport}.`);
    }

    if (attempt.modelRef) {
      supportingParts.push(`Model ${attempt.modelRef}.`);
    } else if (attempt.providerVariant) {
      supportingParts.push(`Variant ${attempt.providerVariant}.`);
    }

    if (attempt.stage) {
      supportingParts.push(`Stage ${attempt.stage}.`);
    }

    return {
      providerId: attempt.providerId,
      providerLabel,
      reasonCode,
      humanReadable: buildAttemptSentence(providerLabel, reasonCode, attempt.reason),
      supportingDetail: supportingParts.join(" ") || undefined,
    };
  });
  const operationalDetail = buildOperationalDetail(trace);
  const primaryFailureReason =
    trace.primaryFailureReason ??
    attempts.find((attempt) => attempt.reasonCode !== "selected")?.humanReadable;
  const supportingParts = [];

  if (trace.selectedTransport) {
    supportingParts.push(`Transport ${trace.selectedTransport}.`);
  }

  if (trace.selectedProviderVariant) {
    supportingParts.push(`Variant ${trace.selectedProviderVariant}.`);
  }

  const mainExplanationParts = [
    selectedProvider
      ? `${selectedProvider} won the latest route.`
      : "No provider won the latest route.",
    trace.selectionReason,
    trace.detail,
  ].filter(Boolean);

  if (operationalDetail.length > 0) {
    mainExplanationParts.push(`Outcome included ${operationalDetail.join(", ")}.`);
  }

  return {
    latestRoute: mainExplanationParts.join(" "),
    mainExplanation: mainExplanationParts.join(" "),
    selectedProvider,
    selectionReason: trace.selectionReason,
    primaryFailureReason,
    failureReason: primaryFailureReason,
    supportingDetail: supportingParts.join(" ") || undefined,
    attempts,
  };
}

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
  return buildPageRouteExplanation(trace).latestRoute;
}

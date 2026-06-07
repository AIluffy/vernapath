import type { StoredWebLlmRuntimeState } from "~/lib/domains/ai/types";
import type { ProviderSummary } from "~/lib/support/observability/provider-summary";
import type { LatestRouteTrace } from "~/lib/domains/translation/types";

type ReleaseChecklistSeverity = "blocking" | "warning";
type ReleaseChecklistStatus = "ready" | "needs-review" | "blocked";

export interface ReleaseChecklistItem {
  id: string;
  title: string;
  description: string;
  severity: ReleaseChecklistSeverity;
  status: ReleaseChecklistStatus;
  detail: string;
}

export interface ReleaseChecklistInput {
  nativeSupported: boolean;
  providers: ProviderSummary[];
  latestRouteTrace?: LatestRouteTrace;
  fallbackTranslationState?: "idle" | "translated" | "restoring";
}

function getEnabledRemoteProviders(providers: ProviderSummary[]): ProviderSummary[] {
  return providers.filter(
    (provider) => provider.kind === "provider" && provider.isRemote && provider.isEnabled,
  );
}

function hasMissingRemoteConfiguration(provider: ProviderSummary): boolean {
  return Boolean(
    (provider.configuration.canConfigureBaseUrl && !provider.configuration.baseUrl?.trim()) ||
    (provider.configuration.canConfigureModel && !provider.configuration.model?.trim()),
  );
}

function hasRemoteSetupGapText(provider: ProviderSummary): boolean {
  const text = [provider.detail, provider.readinessSentence, provider.nextAction]
    .join(" ")
    .toLowerCase();

  return (
    text.includes("setup") ||
    text.includes("required") ||
    text.includes("missing") ||
    text.includes("before enabling") ||
    text.includes("blocked by policy") ||
    text.includes("blocked until") ||
    text.includes("add a base url") ||
    text.includes("add a hosted model endpoint") ||
    text.includes("configure base url") ||
    text.includes("configure hosted model")
  );
}

function getRemoteSetupBlockedProviders(providers: ProviderSummary[]): ProviderSummary[] {
  return getEnabledRemoteProviders(providers).filter((provider) => {
    if (provider.state === "ready") {
      return false;
    }

    return (
      provider.state === "error" ||
      provider.state === "download-required" ||
      provider.state === "unsupported" ||
      provider.state === "unavailable" ||
      hasMissingRemoteConfiguration(provider) ||
      hasRemoteSetupGapText(provider)
    );
  });
}

function getEnabledLocalServerProviders(providers: ProviderSummary[]): ProviderSummary[] {
  return providers.filter(
    (provider) =>
      provider.kind === "provider" &&
      provider.isEnabled &&
      !provider.isRemote &&
      (provider.role.includes("Local") ||
        provider.name === "Ollama" ||
        provider.name === "LM Studio"),
  );
}

function getLocalServerProvidersNeedingReview(providers: ProviderSummary[]): ProviderSummary[] {
  return getEnabledLocalServerProviders(providers).filter(
    (provider) =>
      provider.state !== "ready" ||
      provider.detail.toLowerCase().includes("endpoint") ||
      provider.detail.toLowerCase().includes("model"),
  );
}

function getReadyLocalServerProviders(providers: ProviderSummary[]): ProviderSummary[] {
  return getEnabledLocalServerProviders(providers).filter((provider) => provider.state === "ready");
}

function getBlockedTransportAttempts(
  trace: LatestRouteTrace | undefined,
): LatestRouteTrace["attempts"] {
  return (
    trace?.attempts.filter(
      (attempt) =>
        attempt.state === "unsupported" ||
        attempt.reasonCode === "blocked-by-transport" ||
        attempt.reasonCode === "blocked-by-policy" ||
        attempt.reasonCode === "setup-required",
    ) ?? []
  );
}

export function buildReleaseChecklist(input: ReleaseChecklistInput): ReleaseChecklistItem[] {
  const remoteSetupBlockedProviders = getRemoteSetupBlockedProviders(input.providers);
  const localServerProvidersNeedingReview = getLocalServerProvidersNeedingReview(input.providers);
  const readyLocalServerProviders = getReadyLocalServerProviders(input.providers);
  const blockedTransportAttempts = getBlockedTransportAttempts(input.latestRouteTrace);
  const fallbackRecoveredCleanly =
    Boolean(input.latestRouteTrace?.fallbackTriggered) &&
    input.latestRouteTrace?.outcome === "translation-success";
  const nativeFallbackNeedsReview =
    input.nativeSupported &&
    input.latestRouteTrace?.selectedProvider !== "native-site-switch" &&
    !input.latestRouteTrace?.fallbackTriggered;

  return [
    {
      id: "native-first-routing",
      title: "Site language routing remains trustworthy",
      description:
        "Confirm native switching still wins when the site exposes a reliable native path and fallback only takes over when native switching is unavailable or fails.",
      severity: "blocking",
      status: nativeFallbackNeedsReview ? "needs-review" : "ready",
      detail: nativeFallbackNeedsReview
        ? "A native-capable page is not currently showing a native-success route trace; manually confirm whether fallback was expected."
        : "Current routing data does not show a site-language regression.",
    },
    {
      id: "route-trace-visible",
      title: "Provider and transport traces are visible",
      description:
        "Confirm diagnostics surfaces expose provider attempts, skip reasons, selected transport, cache/batch behavior, and fallback or restore outcomes.",
      severity: "blocking",
      status:
        input.latestRouteTrace &&
        (input.latestRouteTrace.attempts.length > 0 ||
          input.latestRouteTrace.selectedProvider === "native-site-switch")
          ? "ready"
          : "blocked",
      detail: input.latestRouteTrace
        ? `Latest trace outcome: ${input.latestRouteTrace.outcome}.`
        : "No latestRouteTrace snapshot is available for the current tab.",
    },
    {
      id: "remote-gateway-setup",
      title: "Remote-provider setup is explicit before ship",
      description:
        "Hosted model endpoint requirements, privacy impact, and setup-required provider states must remain visible before remote providers are considered release-ready.",
      severity: "warning",
      status: remoteSetupBlockedProviders.length > 0 ? "needs-review" : "ready",
      detail:
        remoteSetupBlockedProviders.length > 0
          ? `Expected blocked or setup-required posture for: ${remoteSetupBlockedProviders.map((provider) => provider.name).join(", ")}. Keep hosted model endpoint, privacy posture, and model guidance visible before ship.`
          : "No enabled remote provider is currently blocked by missing setup.",
    },
    {
      id: "local-server-readiness",
      title: "Local-server fallback readiness is visible",
      description:
        "Local server providers such as Ollama and LM Studio must clearly show endpoint and model readiness before ship.",
      severity: localServerProvidersNeedingReview.length > 0 ? "warning" : "blocking",
      status: localServerProvidersNeedingReview.length > 0 ? "needs-review" : "ready",
      detail:
        localServerProvidersNeedingReview.length > 0
          ? fallbackRecoveredCleanly
            ? `Local fallback degraded or needed setup for: ${localServerProvidersNeedingReview.map((provider) => provider.name).join(", ")}. Routing recovered through another provider, so confirm the explanation stays truthful.`
            : `Local server setup still needs review for: ${localServerProvidersNeedingReview.map((provider) => provider.name).join(", ")}.`
          : readyLocalServerProviders.length > 0
            ? `Ready local-server providers: ${readyLocalServerProviders.map((provider) => provider.name).join(", ")}.`
            : "No enabled local-server translation provider is currently active.",
    },
    {
      id: "transport-downgrade-visible",
      title: "Blocked transports and downgrades are explainable",
      description:
        "Transport blocking, policy blocking, and fast fallback/downgrade paths must remain visible in diagnostics and route traces.",
      severity: "warning",
      status:
        blockedTransportAttempts.length > 0 || input.latestRouteTrace?.fallbackTriggered
          ? "needs-review"
          : "ready",
      detail:
        blockedTransportAttempts.length > 0
          ? `Blocked attempts recorded for: ${blockedTransportAttempts.map((attempt) => attempt.providerId).join(", ")}.`
          : input.latestRouteTrace?.fallbackTriggered
            ? "A fast fallback or downgrade was recorded; confirm the explanation is acceptable."
            : "No blocked transport or downgrade event is currently visible.",
    },
    {
      id: "restore-original-safety",
      title: "Restore-original flow is not left mid-transition",
      description:
        "The page must not be left in a stale restoring state when switching away from fallback translation or restoring original content.",
      severity: "blocking",
      status: input.fallbackTranslationState === "restoring" ? "blocked" : "ready",
      detail:
        input.fallbackTranslationState === "restoring"
          ? "The current tab is still marked as restoring; confirm restore completed cleanly before ship."
          : "No stale restore-in-progress state is visible for the current tab.",
    },
    {
      id: "dynamic-dom-coverage",
      title: "Dynamic DOM and restore scenarios are manually covered",
      description:
        "Milestone-close verification still needs explicit manual coverage for dynamic DOM translation, restore-original behavior, local-first ordering, and blocked remote-provider posture.",
      severity: "warning",
      status: "needs-review",
      detail:
        "Manual milestone-close verification should still cover dynamic DOM updates, restore-original, hosted model routing posture, local-first ordering, and provider-variant cache isolation.",
    },
    {
      id: "build-ready",
      title: "Build and focused verification remain green",
      description:
        "Check, test, and build should pass, with large chunk and browser externalization warnings tracked as non-blocking unless they regress behavior.",
      severity: "warning",
      status: "needs-review",
      detail:
        "Run `vp run extension#check`, `vp run extension#test`, and `vp run extension#build` before final ship review.",
    },
  ];
}

export interface VerificationHighlightsInput {
  latestRouteTrace?: LatestRouteTrace;
  providers: ProviderSummary[];
  fallbackTranslationState?: "idle" | "translated" | "restoring";
  webllmRuntimeState: StoredWebLlmRuntimeState | null;
}

export function buildVerificationHighlights(input: VerificationHighlightsInput): string[] {
  const remoteSetupBlockedProviders = getRemoteSetupBlockedProviders(input.providers);
  const localServerProvidersNeedingReview = getLocalServerProvidersNeedingReview(input.providers);
  const readyLocalServerProviders = getReadyLocalServerProviders(input.providers);
  const blockedTransportAttempts = getBlockedTransportAttempts(input.latestRouteTrace);

  return [
    input.latestRouteTrace
      ? `Latest provider trace: ${input.latestRouteTrace.selectedProvider ?? "none"} via ${input.latestRouteTrace.selectedTransport ?? "unknown"} (${input.latestRouteTrace.outcome}).`
      : "Latest provider trace is not available yet for the current tab.",
    blockedTransportAttempts.length > 0
      ? `Blocked transport/setup attempts recorded for: ${blockedTransportAttempts.map((attempt) => attempt.providerId).join(", ")}.`
      : "No blocked transport attempt is visible in the latest route trace.",
    remoteSetupBlockedProviders.length > 0
      ? `Remote provider setup still needs attention for: ${remoteSetupBlockedProviders.map((provider) => provider.name).join(", ")}.`
      : "No enabled remote provider is currently blocked by missing setup.",
    localServerProvidersNeedingReview.length > 0
      ? `Local-server setup still needs attention for: ${localServerProvidersNeedingReview.map((provider) => provider.name).join(", ")}.`
      : readyLocalServerProviders.length > 0
        ? `Ready local-server providers: ${readyLocalServerProviders.map((provider) => provider.name).join(", ")}.`
        : "No enabled local-server translation provider is currently active.",
    input.fallbackTranslationState === "restoring"
      ? "Restore-original is still in progress for the current tab; verify the page returns to a clean idle state."
      : "Restore-original is not currently stuck in a restoring state.",
    input.webllmRuntimeState?.state === "unsupported"
      ? "WebLLM is unsupported in this environment; verify the UI stays truthful and fallback routing remains explainable."
      : input.webllmRuntimeState?.state === "error"
        ? "WebLLM is degraded; verify retry and downgrade traces remain truthful."
        : "Manual verification should still cover local-first ordering, dynamic DOM updates, restore-original, and hosted remote-provider posture.",
  ];
}

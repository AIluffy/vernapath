import type { ProvidersExperimentalModel } from "../../lib/settings-page-model";

export type ManagedProviderModel = ProvidersExperimentalModel["managedProviders"][number];
export type AiProviderModel = ProvidersExperimentalModel["ai"]["providers"][number];

export function providerRole(
  providersValue: ProvidersExperimentalModel,
  providerId: string,
): string {
  return (
    providersValue.managedProviders.find((provider) => provider.id === providerId)?.role ??
    "Translation provider"
  );
}

export function providerAvailability(provider: ManagedProviderModel): string {
  if (provider.supported === false) {
    return "Unavailable";
  }

  if (provider.state === "ready") {
    return "Ready";
  }

  if (provider.state === "unsupported") {
    return "Unsupported";
  }

  return "Conditional";
}

export function providerBadgeTone(
  provider: ManagedProviderModel,
): "neutral" | "accent" | "success" {
  if (provider.state === "ready") {
    return "success";
  }

  if (
    provider.state === "unsupported" ||
    provider.state === "offline" ||
    provider.state === "not-installed"
  ) {
    return "neutral";
  }

  return "accent";
}

export function aiStatusTone(status: string): "neutral" | "accent" | "success" {
  if (status === "ready") {
    return "success";
  }

  if (
    status === "checking" ||
    status === "initializing" ||
    status === "warming-up" ||
    status === "downloading"
  ) {
    return "accent";
  }

  return "neutral";
}

export function formatStoredAt(value: string | undefined): string {
  if (!value) {
    return "Never";
  }

  const timestamp = Date.parse(value);
  if (!Number.isFinite(timestamp)) {
    return value;
  }

  return new Date(timestamp).toLocaleString();
}

export function toAiListId(providerId: string): string {
  return `ai-models-${providerId.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}`;
}

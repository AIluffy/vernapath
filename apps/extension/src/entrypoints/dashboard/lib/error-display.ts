import type { DashboardMessageKey, DashboardTranslator } from "./dashboard-i18n";

export type AlertVariant = "info" | "warning" | "error" | "success";

export interface AlertAction {
  label: string;
  onClick?: () => void | Promise<void>;
  href?: string;
  disabled?: boolean;
}

export interface AlertMessage {
  variant: AlertVariant;
  title: string;
  description: string;
  actions?: AlertAction[];
  dismissible?: boolean;
}

export type ErrorDisplaySource = "runtime" | "provider" | "provider-save" | "wasm-nmt-registry";

function getErrorText(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }

  if (typeof error === "string") {
    return error;
  }

  if (
    error &&
    typeof error === "object" &&
    "message" in error &&
    typeof error.message === "string"
  ) {
    return error.message;
  }

  return "";
}

function isFetchFailure(error: unknown): boolean {
  return /failed to fetch|network error|networkerror|fetch failed/i.test(getErrorText(error));
}

function createErrorMessage(
  i18n: DashboardTranslator,
  titleKey: DashboardMessageKey,
  descriptionKey: DashboardMessageKey,
): AlertMessage {
  return {
    variant: "error",
    title: i18n.t(titleKey),
    description: i18n.t(descriptionKey),
    dismissible: true,
  };
}

export function formatRuntimeError(
  error: unknown,
  i18n: DashboardTranslator,
  source: ErrorDisplaySource = "runtime",
): AlertMessage {
  if (source === "wasm-nmt-registry") {
    return createErrorMessage(
      i18n,
      "alert.error.wasmRegistry.title",
      "alert.error.wasmRegistry.description",
    );
  }

  if (isFetchFailure(error)) {
    return createErrorMessage(i18n, "alert.error.fetch.title", "alert.error.fetch.description");
  }

  return createErrorMessage(i18n, "alert.error.generic.title", "alert.error.generic.description");
}

export function formatProviderError(
  error: unknown,
  i18n: DashboardTranslator,
  source: ErrorDisplaySource = "provider",
): AlertMessage {
  if (source === "wasm-nmt-registry" || isFetchFailure(error)) {
    return formatRuntimeError(error, i18n, source);
  }

  return createErrorMessage(
    i18n,
    source === "provider-save" ? "alert.error.providerSave.title" : "alert.error.provider.title",
    source === "provider-save"
      ? "alert.error.providerSave.description"
      : "alert.error.provider.description",
  );
}

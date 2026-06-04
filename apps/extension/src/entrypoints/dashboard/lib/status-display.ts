import type { DashboardTranslator } from "./dashboard-i18n";

export type StatusTone = "neutral" | "accent" | "success" | "warning" | "danger";

export type UiStatusKind =
  | "ready"
  | "not_ready"
  | "disabled"
  | "checking"
  | "connected"
  | "disconnected"
  | "failed"
  | "not_configured"
  | "not_downloaded"
  | "loading";

export interface StatusPresentation {
  kind: UiStatusKind;
  label: string;
  tone: StatusTone;
}

const STATUS_ALIASES: Record<string, UiStatusKind> = {
  available: "ready",
  cached: "ready",
  configured: "ready",
  downloaded: "ready",
  enabled: "ready",
  loaded: "ready",
  ready: "ready",
  active: "connected",
  connected: "connected",
  unreachable: "disconnected",
  disconnected: "disconnected",
  offline: "disconnected",
  disabled: "disabled",
  checking: "checking",
  initializing: "loading",
  loading: "loading",
  downloading: "loading",
  "warming-up": "loading",
  warmup: "loading",
  "not-configured": "not_configured",
  unconfigured: "not_configured",
  not_configured: "not_configured",
  "download-required": "not_downloaded",
  "not-downloaded": "not_downloaded",
  "not-loaded": "not_downloaded",
  not_downloaded: "not_downloaded",
  unavailable: "not_ready",
  unsupported: "not_ready",
  "not-installed": "not_ready",
  "not-ready": "not_ready",
  not_ready: "not_ready",
  error: "failed",
  failed: "failed",
  "load-failed": "failed",
  "failed-to-fetch": "failed",
};

const STATUS_LABEL_KEYS: Record<UiStatusKind, Parameters<DashboardTranslator["t"]>[0]> = {
  ready: "status.ready",
  not_ready: "status.notReady",
  disabled: "status.disabled",
  checking: "status.checking",
  connected: "status.connected",
  disconnected: "status.disconnected",
  failed: "status.failed",
  not_configured: "status.notConfigured",
  not_downloaded: "status.notDownloaded",
  loading: "status.loading",
};

const STATUS_TONES: Record<UiStatusKind, StatusTone> = {
  ready: "success",
  connected: "success",
  checking: "accent",
  loading: "accent",
  not_downloaded: "neutral",
  disabled: "neutral",
  disconnected: "neutral",
  not_configured: "warning",
  not_ready: "warning",
  failed: "danger",
};

function normalizeStatusValue(status: string | null | undefined): string {
  return String(status ?? "")
    .trim()
    .replace(/([a-z])([A-Z])/g, "$1-$2")
    .replace(/[_\s]+/g, "-")
    .toLowerCase();
}

export function getStatusKind(status: string | null | undefined): UiStatusKind {
  const normalized = normalizeStatusValue(status);
  if (!normalized) {
    return "not_ready";
  }

  return STATUS_ALIASES[normalized] ?? "not_ready";
}

export function getStatusPresentation(
  status: string | null | undefined,
  i18n: DashboardTranslator,
): StatusPresentation {
  const kind = getStatusKind(status);
  return {
    kind,
    label: i18n.t(STATUS_LABEL_KEYS[kind]),
    tone: STATUS_TONES[kind],
  };
}

export function getProviderStatusLabel(
  status: string | null | undefined,
  i18n: DashboardTranslator,
): string {
  return getStatusPresentation(status, i18n).label;
}

export function getProviderStatusTone(status: string | null | undefined): StatusTone {
  return STATUS_TONES[getStatusKind(status)];
}

export function getRuntimeStatusLabel(
  status: string | null | undefined,
  i18n: DashboardTranslator,
): string {
  return getStatusPresentation(status, i18n).label;
}

export function getRuntimeStatusTone(status: string | null | undefined): StatusTone {
  return STATUS_TONES[getStatusKind(status)];
}

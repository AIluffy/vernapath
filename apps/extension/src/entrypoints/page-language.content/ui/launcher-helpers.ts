import type {
  LanguageUiStatus,
  ResolvedLanguageEntry,
  SiteLanguageCapability,
} from "~/lib/domains/language/types";
import type { PageDebugPanelSnapshot } from "~/lib/platform/messaging/protocol";
import type { DebugActionId } from "~/lib/support/debug/actions";

export function createEmptyCapability(): SiteLanguageCapability {
  return {
    supportedLanguages: [],
    confidence: 0,
    switchMode: "unknown",
  };
}

export function getInitialLanguageStatus(entries: ResolvedLanguageEntry[]): LanguageUiStatus {
  return entries.some((entry) => entry.available) ? "idle" : "failed";
}

export function getGroupSelectionState(
  actionIds: DebugActionId[],
  enabledDebugActions: DebugActionId[],
): {
  checked: boolean;
  indeterminate: boolean;
} {
  const enabledCount = actionIds.filter((actionId) =>
    enabledDebugActions.includes(actionId),
  ).length;
  return {
    checked: enabledCount === actionIds.length,
    indeterminate: enabledCount > 0 && enabledCount < actionIds.length,
  };
}

export function clampFloatingLauncherPosition(
  position: { x: number; y: number },
  bounds: { width: number; height: number },
  viewport: { width: number; height: number },
  margin: number,
): { x: number; y: number } {
  const maxX = Math.max(margin, viewport.width - bounds.width - margin);
  const maxY = Math.max(margin, viewport.height - bounds.height - margin);

  return {
    x: Math.min(Math.max(margin, position.x), maxX),
    y: Math.min(Math.max(margin, position.y), maxY),
  };
}

export function formatRuntimeLabel(value?: string): string {
  if (!value) {
    return "Unknown";
  }

  return value
    .replace(/\+/g, " + ")
    .replace(/-/g, " ")
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

export function formatProviderName(providerId?: string): string {
  if (!providerId) {
    return "Not selected";
  }

  return providerId.replace(/-/g, " ").replace(/\b\w/g, (character) => character.toUpperCase());
}

export function formatTime(value?: string): string {
  if (!value) {
    return "Not recorded";
  }

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
}

export function formatPayload(payload?: Record<string, unknown>): string {
  if (!payload) {
    return "";
  }

  try {
    return JSON.stringify(payload, null, 2);
  } catch {
    return "";
  }
}

export function getPageHost(url?: string): string {
  try {
    return url ? new URL(url).host.replace(/^www\./, "") : "No active page";
  } catch {
    return "No active page";
  }
}

export function createEmptyDebugSnapshot(): PageDebugPanelSnapshot {
  return {
    settings: {
      debug: true,
      showFloatingSwitcher: true,
      diagnosticsEnabled: true,
      nativeFirst: true,
      fallbackTranslation: {
        selectedProviderId: "ollama",
      },
      currentMode: "enhanced",
      debugEnabledActions: [],
    },
    page: {
      url: window.location.href,
      title: document.title,
    },
    capability: createEmptyCapability(),
    entries: [],
    session: null,
    providers: [],
    cacheSummary: {
      capability: {
        hits: 0,
        misses: 0,
        entries: 0,
      },
      recipe: {
        hits: 0,
        misses: 0,
        entries: 0,
      },
      translation: {
        hits: 0,
        misses: 0,
        entries: 0,
      },
    },
    recentLogs: [],
    lastProviderSelection: undefined,
    routeExplanation: undefined,
    runtime: {
      configuredStrategy: "Native First - enhanced",
      activeStrategy: "Detection analysis",
      currentStage: "Awaiting detection",
      stageDetail:
        "Open refresh analysis to resolve the current site's language capability and route.",
    },
  };
}

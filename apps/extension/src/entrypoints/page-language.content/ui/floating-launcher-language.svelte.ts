import { COMMON_LANGUAGE_OPTIONS } from "~/lib/domains/language/common-language-options";
import type {
  LanguageUiStatus,
  ResolvedLanguageEntry,
  SiteLanguageCapability,
} from "~/lib/domains/language/types";
import { subscribeLanguageStatus } from "~/lib/platform/messaging/content-handlers";
import { requestLanguageSwitch, requestOpenDashboard } from "~/lib/platform/messaging/rpc";
import { createNativeChoiceCountLabel, getInitialLanguageStatus } from "./launcher-helpers";

interface FloatingLauncherLanguageInput {
  capability: SiteLanguageCapability;
  entries: ResolvedLanguageEntry[];
  defaultTargetLanguage?: string;
}

interface ProviderCompatibility {
  compatible: boolean;
  detail: string;
}

function getConfiguredSelection(code?: string): string {
  if (code && COMMON_LANGUAGE_OPTIONS.some((option) => option.code === code)) {
    return code;
  }

  return COMMON_LANGUAGE_OPTIONS[0]?.code ?? "";
}

function formatModeLabel(mode?: SiteLanguageCapability["switchMode"]): string {
  return (mode ?? "unknown").replace(/-/g, " ");
}

function formatCapabilitySourceLabel(source?: SiteLanguageCapability["capabilitySource"]): string {
  if (!source) {
    return "live scan";
  }

  return source.replace(/\+/g, " + ").replace(/-/g, " ");
}

export function createFloatingLauncherLanguageController(input: FloatingLauncherLanguageInput) {
  const initialEntries = [...input.entries];
  let isApplying = $state(false);
  let isOpeningDashboard = $state(false);
  let currentCapability = $state<SiteLanguageCapability>(input.capability);
  let currentEntries = $state<ResolvedLanguageEntry[]>(initialEntries);
  let selectedLanguage = $state(getConfiguredSelection(input.defaultTargetLanguage));
  let status = $state<LanguageUiStatus>(getInitialLanguageStatus(initialEntries));
  let statusDetail = $state("");

  const activeLanguage = $derived(
    currentEntries.find((entry) => entry.active)?.label ?? currentCapability.pageLang ?? "unknown",
  );
  const switchModeLabel = $derived(formatModeLabel(currentCapability.switchMode));
  const capabilitySourceLabel = $derived(
    formatCapabilitySourceLabel(currentCapability.capabilitySource),
  );
  const confidenceScore = $derived(
    Math.max(0, Math.min(100, Math.round((currentCapability.confidence ?? 0) * 100))),
  );
  const choiceCountLabel = $derived(createNativeChoiceCountLabel(currentEntries));

  function applyLanguageState(
    nextCapability: SiteLanguageCapability,
    nextEntries: ResolvedLanguageEntry[],
    nextStatus: LanguageUiStatus = getInitialLanguageStatus(nextEntries),
    nextDetail = "",
  ) {
    currentCapability = nextCapability;
    currentEntries = nextEntries;
    selectedLanguage = getConfiguredSelection(selectedLanguage);
    status = nextStatus;
    statusDetail = nextDetail;
  }

  function syncDefaultTargetLanguage(defaultTargetLanguage: string): void {
    selectedLanguage = getConfiguredSelection(defaultTargetLanguage);
  }

  function setStatusDetail(detail: string): void {
    statusDetail = detail;
  }

  async function handleApply(
    selectedProviderCompatibility: ProviderCompatibility | null | undefined,
    setExpanded: (nextExpanded: boolean) => Promise<void>,
  ) {
    if (!selectedLanguage || isApplying) {
      return;
    }

    if (selectedProviderCompatibility?.compatible === false) {
      status = "failed";
      statusDetail = selectedProviderCompatibility.detail;
      return;
    }

    isApplying = true;
    try {
      const result = await requestLanguageSwitch(selectedLanguage);
      applyLanguageState(result.capability, result.entries, result.status);
      if (result.status === "success" || result.status === "fallback") {
        await setExpanded(false);
      }
    } catch (error: unknown) {
      status = "failed";
      statusDetail =
        error instanceof Error
          ? error.message
          : "Unable to switch language with the current route and provider setup.";
    } finally {
      isApplying = false;
    }
  }

  async function handleOpenDashboard(setExpanded: (nextExpanded: boolean) => Promise<void>) {
    if (isOpeningDashboard) {
      return;
    }

    isOpeningDashboard = true;
    try {
      await requestOpenDashboard("dashboard");
      await setExpanded(false);
    } finally {
      isOpeningDashboard = false;
    }
  }

  function mount() {
    return subscribeLanguageStatus((payload) => {
      status = payload.status;
      statusDetail = payload.detail ?? "";
      if (payload.status !== "switching") {
        isApplying = false;
      }
    });
  }

  return {
    get activeLanguage() {
      return activeLanguage;
    },
    get capabilitySourceLabel() {
      return capabilitySourceLabel;
    },
    get choiceCountLabel() {
      return choiceCountLabel;
    },
    get confidenceScore() {
      return confidenceScore;
    },
    get currentCapability() {
      return currentCapability;
    },
    get isApplying() {
      return isApplying;
    },
    get isOpeningDashboard() {
      return isOpeningDashboard;
    },
    get selectedLanguage() {
      return selectedLanguage;
    },
    set selectedLanguage(nextLanguage: string) {
      selectedLanguage = nextLanguage;
    },
    get status() {
      return status;
    },
    get statusDetail() {
      return statusDetail;
    },
    get switchModeLabel() {
      return switchModeLabel;
    },
    handleApply,
    handleOpenDashboard,
    mount,
    setStatusDetail,
    syncDefaultTargetLanguage,
  };
}

export type FloatingLauncherLanguageController = ReturnType<
  typeof createFloatingLauncherLanguageController
>;

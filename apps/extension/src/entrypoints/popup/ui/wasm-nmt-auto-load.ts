import type { StoredWasmNmtRuntimeState } from "~/lib/domains/translation/providers/wasm-nmt-runtime";
import { requestOffscreenTask } from "~/lib/platform/messaging/rpc";
import type { AppSettingsSnapshot } from "~/lib/support/app-settings-snapshot";
import {
  createFloatingWasmNmtModelLoad,
  shouldAutoLoadFloatingWasmNmtModel,
  type FloatingWasmNmtModelLoad,
} from "./launcher-helpers";

export interface WasmNmtLanguagePairSelection {
  sourceLanguage?: string;
  targetLanguage: string;
}

export function createWasmNmtAutoLoadRequest(
  settings: AppSettingsSnapshot,
  runtimeState: StoredWasmNmtRuntimeState | null,
  languagePair: WasmNmtLanguagePairSelection,
): FloatingWasmNmtModelLoad | null {
  if (!languagePair.targetLanguage.trim()) {
    return null;
  }

  const modelLoad = createFloatingWasmNmtModelLoad(settings, runtimeState, languagePair);
  if (shouldAutoLoadFloatingWasmNmtModel(settings, modelLoad)) {
    return modelLoad;
  }

  if (runtimeState?.state !== "unsupported" && modelLoad?.status === "unsupported") {
    return {
      ...modelLoad,
      status: "download-required",
      statusLabel: "Not loaded",
      detail: `Checking WASM NMT support for ${modelLoad.pairLabel}.`,
      action: "initialize",
      actionLabel: modelLoad.cached ? "Load pair" : "Download pair",
    };
  }

  return null;
}

export async function requestWasmNmtProviderInitialize(
  modelLoad: FloatingWasmNmtModelLoad,
): Promise<void> {
  if (!modelLoad.action) {
    return;
  }

  await requestOffscreenTask({
    task: "execution.provider-task",
    providerId: "wasm-nmt",
    providerTask: "provider.initialize",
    providerContext: {
      sourceLanguage: modelLoad.sourceLanguage,
      targetLanguage: modelLoad.targetLanguage,
    },
  });
}

import type {
  DashboardOpenResponse,
  DebugPanelClearPageCachesResponse,
  DebugPanelSnapshotResponse,
  DebugProviderModelsResponse,
  ExtensionMessage,
  ExtensionResponse,
  LanguageResolvePayload,
  LanguageOperationPayload,
  LanguageStatusMessage,
  OffscreenTaskPayload,
  OffscreenTaskResult,
  PageDebugPanelSnapshot,
  TranslationRestoreResponse,
} from "~/lib/platform/messaging/protocol";
import type { DashboardPageRoute } from "~/lib/platform/browser/dashboard-page";
import type { DebugActionId } from "~/lib/support/debug/actions";

export async function sendExtensionMessage(message: ExtensionMessage): Promise<ExtensionResponse> {
  return (await browser.runtime.sendMessage(message)) as ExtensionResponse;
}

export async function sendTabMessage(
  tabId: number,
  message: ExtensionMessage,
): Promise<ExtensionResponse> {
  return (await browser.tabs.sendMessage(tabId, message)) as ExtensionResponse;
}

function assertSuccess(
  response: ExtensionResponse,
): asserts response is Exclude<ExtensionResponse, { ok: false }> {
  if (!response.ok) {
    throw new Error(response.error);
  }
}

export async function requestLanguageResolve(
  options: { forceFresh?: boolean; debugAllowedActions?: DebugActionId[] } = {},
): Promise<LanguageResolvePayload> {
  const response = await sendExtensionMessage({
    type: "language.resolve",
    payload: options,
  });
  assertSuccess(response);
  return response.data as LanguageResolvePayload;
}

export async function requestLanguageSwitch(
  targetLanguage: string,
  options: { debugAllowedActions?: DebugActionId[] } = {},
): Promise<LanguageOperationPayload> {
  const response = await sendExtensionMessage({
    type: "language.switch",
    payload: { targetLanguage, ...options },
  });
  assertSuccess(response);
  return response.data as LanguageOperationPayload;
}

export async function requestTranslationFallback(payload: {
  targetLanguage: string;
  sourceLanguage?: string;
  debugAllowedActions?: DebugActionId[];
}): Promise<LanguageOperationPayload> {
  const response = await sendExtensionMessage({
    type: "translation.fallback",
    payload,
  });
  assertSuccess(response);
  return response.data as LanguageOperationPayload;
}

export async function requestTranslationRestore(): Promise<TranslationRestoreResponse["data"]> {
  const response = await sendExtensionMessage({
    type: "translation.restore",
  });
  assertSuccess(response);
  return response.data as TranslationRestoreResponse["data"];
}

export async function requestOpenDashboard(
  route: DashboardPageRoute,
): Promise<DashboardOpenResponse["data"]> {
  const response = await sendExtensionMessage({
    type: "dashboard.open",
    payload: { route },
  });
  assertSuccess(response);
  return response.data as DashboardOpenResponse["data"];
}

export async function requestDebugPanelSnapshot(
  options: { forceFresh?: boolean } = {},
): Promise<PageDebugPanelSnapshot> {
  const response = await sendExtensionMessage({
    type: "debug.panel.snapshot",
    payload: options,
  });
  assertSuccess(response);
  return (response as DebugPanelSnapshotResponse).data;
}

export async function requestClearPageDebugCaches(): Promise<PageDebugPanelSnapshot> {
  const response = await sendExtensionMessage({
    type: "debug.panel.clear-page-caches",
  });
  assertSuccess(response);
  return (response as DebugPanelClearPageCachesResponse).data;
}

export function createLanguageStatusMessage(
  payload: LanguageStatusMessage["payload"],
): LanguageStatusMessage {
  return {
    type: "language.status",
    payload,
  };
}

export async function requestOffscreenTask(
  payload: OffscreenTaskPayload,
): Promise<OffscreenTaskResult> {
  const response = await sendExtensionMessage({
    type: "offscreen.task",
    payload,
  });
  assertSuccess(response);
  return response.data as OffscreenTaskResult;
}

export async function requestProviderModels(
  providerId: string,
  baseUrl?: string,
): Promise<DebugProviderModelsResponse["data"]> {
  const response = await sendExtensionMessage({
    type: "debug.provider-models",
    payload: { providerId, baseUrl },
  });
  assertSuccess(response);
  return response.data as DebugProviderModelsResponse["data"];
}

import type {
  AppOpenResponse,
  ExtensionMessage,
  ExtensionResponse,
  LanguageResolvePayload,
  LanguageOperationPayload,
  LanguageStatusMessage,
  OffscreenTaskPayload,
  OffscreenTaskResult,
} from "~/lib/messaging/protocol";
import type { ExtensionAppRoute } from "~/lib/browser/extension-app";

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

export async function requestLanguageResolve(): Promise<LanguageResolvePayload> {
  const response = await sendExtensionMessage({
    type: "language.resolve",
  });
  assertSuccess(response);
  return response.data as LanguageResolvePayload;
}

export async function requestLanguageSwitch(
  targetLanguage: string,
): Promise<LanguageOperationPayload> {
  const response = await sendExtensionMessage({
    type: "language.switch",
    payload: { targetLanguage },
  });
  assertSuccess(response);
  return response.data as LanguageOperationPayload;
}

export async function requestTranslationFallback(payload: {
  targetLanguage: string;
  sourceLanguage?: string;
}): Promise<LanguageOperationPayload> {
  const response = await sendExtensionMessage({
    type: "translation.fallback",
    payload,
  });
  assertSuccess(response);
  return response.data as LanguageOperationPayload;
}

export async function requestOpenExtensionApp(
  route: ExtensionAppRoute,
): Promise<AppOpenResponse["data"]> {
  const response = await sendExtensionMessage({
    type: "app.open",
    payload: { route },
  });
  assertSuccess(response);
  return response.data as AppOpenResponse["data"];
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

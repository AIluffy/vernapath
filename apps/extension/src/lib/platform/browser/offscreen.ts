import type { OffscreenTaskPayload, OffscreenTaskResult } from "~/lib/platform/messaging/protocol";
import { supportsOffscreen } from "~/lib/platform/browser/target";

const OFFSCREEN_URL = "/offscreen.html";

type OffscreenReason =
  | "AUDIO_PLAYBACK"
  | "BLOBS"
  | "CLIPBOARD"
  | "DOM_PARSER"
  | "DOM_SCRAPING"
  | "IFRAME_SCRIPTING"
  | "TESTING";

interface OffscreenRuntimeApi {
  getContexts(input: { contextTypes: string[]; documentUrls: string[] }): Promise<unknown[]>;
}

interface OffscreenDocumentApi {
  createDocument(input: {
    url: string;
    reasons: OffscreenReason[];
    justification: string;
  }): Promise<void>;
  closeDocument(): Promise<void>;
}

interface ChromeOffscreenApi {
  runtime: OffscreenRuntimeApi;
  offscreen?: OffscreenDocumentApi;
}

export async function ensureOffscreenDocument(
  reasons: OffscreenReason[],
  justification: string,
): Promise<void> {
  const chromeApi = (
    globalThis as typeof globalThis & {
      chrome?: ChromeOffscreenApi;
    }
  ).chrome;

  if (!supportsOffscreen() || !chromeApi?.offscreen) {
    return;
  }

  const existingContexts = await chromeApi.runtime.getContexts({
    contextTypes: ["OFFSCREEN_DOCUMENT"],
    documentUrls: [browser.runtime.getURL(OFFSCREEN_URL)],
  });

  if (existingContexts.length > 0) {
    return;
  }

  await chromeApi.offscreen.createDocument({
    url: OFFSCREEN_URL,
    reasons,
    justification,
  });
}

export async function closeOffscreenDocument(): Promise<void> {
  const chromeApi = (
    globalThis as typeof globalThis & {
      chrome?: ChromeOffscreenApi;
    }
  ).chrome;

  if (!supportsOffscreen() || !chromeApi?.offscreen) {
    return;
  }

  await chromeApi.offscreen.closeDocument();
}

export async function runOffscreenTask(
  payload: OffscreenTaskPayload,
): Promise<OffscreenTaskResult> {
  await ensureOffscreenDocument(
    ["DOM_PARSER", "IFRAME_SCRIPTING"],
    "Host WebLLM runtime lifecycle and heavy translation tasks away from popup and content script surfaces.",
  );

  const response = await browser.runtime.sendMessage({
    type: "offscreen.task.local",
    payload,
  });

  if (!response?.ok) {
    throw new Error(response?.error ?? "Offscreen task failed");
  }

  return response.data as OffscreenTaskResult;
}

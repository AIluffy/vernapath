import type { OffscreenTaskPayload, OffscreenTaskResult } from "~/lib/platform/messaging/protocol";
import { supportsOffscreen } from "~/lib/platform/browser/target";

const OFFSCREEN_URL = "/offscreen.html";
const OFFSCREEN_MESSAGE_RETRY_DELAYS_MS = [0, 25, 100, 250, 500, 1_000] as const;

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

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function isTransientOffscreenMessageError(error: unknown): boolean {
  const message = getErrorMessage(error);
  return (
    message.includes("Could not establish connection. Receiving end does not exist") ||
    message.includes("message channel closed before a response was received")
  );
}

async function waitForOffscreenRetry(delayMs: number): Promise<void> {
  if (delayMs <= 0) {
    return;
  }

  await new Promise<void>((resolve) => {
    setTimeout(resolve, delayMs);
  });
}

async function sendOffscreenTaskMessage(
  payload: OffscreenTaskPayload,
): Promise<{ ok?: boolean; error?: string; data?: unknown } | undefined> {
  let lastError: unknown;

  for (const delayMs of OFFSCREEN_MESSAGE_RETRY_DELAYS_MS) {
    await waitForOffscreenRetry(delayMs);

    try {
      return await browser.runtime.sendMessage({
        type: "offscreen.task.local",
        payload,
      });
    } catch (error: unknown) {
      lastError = error;
      if (!isTransientOffscreenMessageError(error)) {
        throw error;
      }
    }
  }

  throw lastError;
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

  const response = await sendOffscreenTaskMessage(payload);

  if (!response?.ok) {
    throw new Error(response?.error ?? "Offscreen task failed");
  }

  return response.data as OffscreenTaskResult;
}

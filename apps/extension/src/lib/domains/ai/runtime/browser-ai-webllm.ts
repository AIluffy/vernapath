import { generateText } from "ai";
import {
  createWebLLM,
  type WebLLMLanguageModel,
  type WebLLMProgress,
  type WebLLMSettings,
} from "@browser-ai/web-llm";
import type { MLCEngineInterface } from "@mlc-ai/web-llm";
import type { AiGenerateInput, WebLlmRuntimeDiagnostics } from "~/lib/domains/ai/types";
import { reportSuppressedError } from "~/lib/support/shared/errors";

const browserAiWebLlmProvider = createWebLLM();

type BrowserAiWebLlmEngineLike = MLCEngineInterface & {
  unload(): Promise<void>;
  getGPUVendor?(): Promise<string>;
  getMaxStorageBufferBindingSize?(): Promise<number>;
};

export type BrowserAiWebLlmModel = WebLLMLanguageModel;

// Workaround: @browser-ai/web-llm does not expose a public cleanup API.
// We need access to internal fields to properly reset engine state after unload.
interface WebLlmModelInternals {
  engine?: BrowserAiWebLlmEngineLike;
  initializationPromise?: Promise<unknown>;
  isInitialized?: boolean;
}

function getModelInternals(model: BrowserAiWebLlmModel): WebLlmModelInternals {
  return model as unknown as WebLlmModelInternals;
}

function getBrowserAiWebLlmEngine(
  model: BrowserAiWebLlmModel,
): BrowserAiWebLlmEngineLike | undefined {
  return getModelInternals(model).engine;
}

async function readOptionalWebLlmDiagnostic<T>(
  label: string,
  task: Promise<T> | undefined,
): Promise<T | undefined> {
  if (!task) {
    return undefined;
  }

  try {
    return await task;
  } catch (error: unknown) {
    reportSuppressedError("browser-ai-webllm", `Failed to read ${label} diagnostic.`, error);
    return undefined;
  }
}

function createBrowserAiMessages(input: AiGenerateInput) {
  return [
    ...(input.messages ?? []),
    ...(input.prompt ? [{ role: "user" as const, content: input.prompt }] : []),
  ];
}

function createBrowserAiSystemPrompt(input: AiGenerateInput): string | undefined {
  const responseFormat = input.generation?.responseFormat;
  const jsonInstruction =
    responseFormat?.type === "json_object" || input.structured
      ? [
          "Return a valid JSON object only.",
          responseFormat?.type === "json_object" && responseFormat.schemaName
            ? `Schema name: ${responseFormat.schemaName}.`
            : undefined,
        ]
          .filter(Boolean)
          .join(" ")
      : undefined;

  return [input.system, jsonInstruction].filter(Boolean).join("\n\n") || undefined;
}

export function createBrowserAiWebLlmModel(
  modelId: string,
  settings: WebLLMSettings = {},
): BrowserAiWebLlmModel {
  return browserAiWebLlmProvider.chat(modelId, settings);
}

export function isBrowserAiWebLlmModelReady(model: BrowserAiWebLlmModel): boolean {
  return model.isModelInitialized;
}

export async function initializeBrowserAiWebLlmModel(model: BrowserAiWebLlmModel): Promise<void> {
  await model.createSessionWithProgress();
}

export async function generateBrowserAiWebLlmText(
  input: AiGenerateInput,
  model: BrowserAiWebLlmModel,
): Promise<{
  text: string;
  model: string;
  raw: unknown;
}> {
  const result = await generateText({
    model,
    system: createBrowserAiSystemPrompt(input),
    messages: createBrowserAiMessages(input),
    temperature: input.generation?.temperature,
    topP: input.generation?.topP,
    maxOutputTokens: input.generation?.maxTokens,
    stopSequences: input.generation?.stop,
  });

  return {
    text: result.text.trim(),
    model: result.response.modelId ?? model.modelId,
    raw: result.response,
  };
}

export async function unloadBrowserAiWebLlmModel(
  model: BrowserAiWebLlmModel | null,
): Promise<void> {
  if (!model) {
    return;
  }

  const internals = getModelInternals(model);
  await getBrowserAiWebLlmEngine(model)
    ?.unload()
    .catch((error: unknown) => {
      reportSuppressedError("browser-ai-webllm", "Failed to unload WebLLM engine.", error, {
        modelId: model.modelId,
      });
    });
  internals.engine = undefined;
  internals.initializationPromise = undefined;
  internals.isInitialized = false;
}

export async function captureBrowserAiWebLlmDiagnostics(
  model: BrowserAiWebLlmModel | null,
): Promise<WebLlmRuntimeDiagnostics | undefined> {
  const engine = model ? getBrowserAiWebLlmEngine(model) : undefined;
  if (!engine) {
    return undefined;
  }

  const [gpuVendor, maxStorageBufferBindingSize] = await Promise.all([
    readOptionalWebLlmDiagnostic("GPU vendor", engine.getGPUVendor?.()),
    readOptionalWebLlmDiagnostic(
      "max storage buffer binding size",
      engine.getMaxStorageBufferBindingSize?.(),
    ),
  ]);

  return {
    gpuVendor: gpuVendor || undefined,
    maxStorageBufferBindingSize,
  };
}

export type { WebLLMProgress };

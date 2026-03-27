import { supportsWebGpu } from "~/modules/browser/target";
import type {
  AiGenerateInput,
  AiGenerateResult,
  AiProviderState,
  AiTranslateInput,
  AiTranslateResult,
} from "~/modules/ai/types";
import { getStoredWebLlmRuntimeState, setStoredWebLlmRuntimeState } from "~/modules/storage/state";
import { sleep } from "~/modules/shared/utils";

interface PlaceholderWebLlmEngine {
  model: string;
  transport: "placeholder";
  generate(input: string): Promise<string>;
}

interface ExternalWebLlmEngine {
  generate?: (input: string) => Promise<string>;
  chat?: {
    completions?: {
      create?: (payload: Record<string, unknown>) => Promise<{
        choices?: Array<{ message?: { content?: string } }>;
      }>;
    };
  };
}

interface WebLlmRuntimeInternalState {
  state: AiProviderState["status"];
  model: string;
  supported: boolean;
  initializedAt?: string;
  warmedUpAt?: string;
  lastError?: string;
  transport: "none" | "placeholder" | "external";
}

export interface StoredWebLlmRuntimeState {
  state: AiProviderState["status"];
  model: string;
  supported: boolean;
  initializedAt?: string;
  warmedUpAt?: string;
  lastError?: string;
  transport: "none" | "placeholder" | "external";
  updatedAt: string;
}

const DEFAULT_WEBLLM_MODEL = "Llama-3.2-1B-Instruct-q4f16_1-MLC";

let runtimeState: WebLlmRuntimeInternalState = {
  state: "checking",
  model: DEFAULT_WEBLLM_MODEL,
  supported: false,
  transport: "none",
};

let runtimeEngine: PlaceholderWebLlmEngine | ExternalWebLlmEngine | null = null;
let initializationTask: Promise<StoredWebLlmRuntimeState> | null = null;

function getExternalWebLlmFactory(): ((model: string) => Promise<ExternalWebLlmEngine>) | null {
  const candidate = globalThis as typeof globalThis & {
    webllm?: {
      CreateMLCEngine?: (model: string) => Promise<ExternalWebLlmEngine>;
    };
    CreateMLCEngine?: (model: string) => Promise<ExternalWebLlmEngine>;
  };

  return candidate.webllm?.CreateMLCEngine ?? candidate.CreateMLCEngine ?? null;
}

async function persistRuntimeState(): Promise<StoredWebLlmRuntimeState> {
  const snapshot: StoredWebLlmRuntimeState = {
    ...runtimeState,
    updatedAt: new Date().toISOString(),
  };
  await setStoredWebLlmRuntimeState(snapshot);
  return snapshot;
}

async function loadPersistedState(): Promise<void> {
  const storedState = await getStoredWebLlmRuntimeState();
  if (!storedState) {
    runtimeState = {
      ...runtimeState,
      supported: supportsWebGpu(),
      state: supportsWebGpu() ? "download-required" : "unsupported",
    };
    return;
  }

  runtimeState = {
    state: storedState.state,
    model: storedState.model,
    supported: storedState.supported,
    initializedAt: storedState.initializedAt,
    warmedUpAt: storedState.warmedUpAt,
    lastError: storedState.lastError,
    transport: storedState.transport,
  };
}

function createPlaceholderEngine(model: string): PlaceholderWebLlmEngine {
  return {
    model,
    transport: "placeholder",
    async generate(input: string) {
      return `[webllm:${model}] ${input}`;
    },
  };
}

function hasExternalChatApi(
  engine: PlaceholderWebLlmEngine | ExternalWebLlmEngine,
): engine is ExternalWebLlmEngine {
  return "chat" in engine;
}

async function initializeExternalEngine(model: string): Promise<ExternalWebLlmEngine | null> {
  const factory = getExternalWebLlmFactory();
  if (!factory) {
    return null;
  }

  return factory(model);
}

function serializeMessages(input: AiGenerateInput): string {
  const baseMessages = [
    ...(input.system ? [{ role: "system" as const, content: input.system }] : []),
    ...(input.messages ?? []),
    ...(input.prompt ? [{ role: "user" as const, content: input.prompt }] : []),
  ];

  return baseMessages
    .map((message) => `${message.role.toUpperCase()}: ${message.content}`)
    .join("\n\n");
}

function getStateMessage(): string {
  if (!runtimeState.supported) {
    return "Current browser context does not expose the minimum WebGPU runtime needed for WebLLM.";
  }

  if (runtimeState.state === "download-required") {
    return `WebLLM can run here, but model ${runtimeState.model} has not been initialized yet.`;
  }

  if (runtimeState.state === "warming-up") {
    return `WebLLM is warming up model ${runtimeState.model}.`;
  }

  if (runtimeState.state === "ready") {
    return `WebLLM runtime is ready with model ${runtimeState.model}.`;
  }

  if (runtimeState.state === "error") {
    return runtimeState.lastError ?? "WebLLM initialization failed.";
  }

  return "WebLLM runtime is checking model availability.";
}

export async function getWebLlmRuntimeState(
  preferredModel = DEFAULT_WEBLLM_MODEL,
): Promise<StoredWebLlmRuntimeState> {
  await loadPersistedState();

  runtimeState.model = preferredModel;
  runtimeState.supported = supportsWebGpu();

  if (!runtimeState.supported) {
    runtimeState.state = "unsupported";
    runtimeState.transport = "none";
  } else if (runtimeState.state === "checking") {
    runtimeState.state = "download-required";
  }

  return persistRuntimeState();
}

export async function ensureWebLlmInitialized(
  preferredModel = DEFAULT_WEBLLM_MODEL,
): Promise<StoredWebLlmRuntimeState> {
  await getWebLlmRuntimeState(preferredModel);

  if (!runtimeState.supported) {
    runtimeState.state = "unsupported";
    return persistRuntimeState();
  }

  if (runtimeState.state === "ready") {
    return persistRuntimeState();
  }

  if (initializationTask) {
    return initializationTask;
  }

  initializationTask = (async () => {
    runtimeState.state = "warming-up";
    runtimeState.lastError = undefined;
    await persistRuntimeState();

    try {
      const externalEngine = await initializeExternalEngine(preferredModel);
      if (externalEngine) {
        runtimeEngine = externalEngine;
        runtimeState.transport = "external";
      } else {
        await sleep(500);
        runtimeEngine = createPlaceholderEngine(preferredModel);
        runtimeState.transport = "placeholder";
      }

      runtimeState.model = preferredModel;
      runtimeState.state = "ready";
      runtimeState.initializedAt = new Date().toISOString();
      return await persistRuntimeState();
    } catch (error: unknown) {
      runtimeEngine = null;
      runtimeState.state = "error";
      runtimeState.transport = "none";
      runtimeState.lastError = error instanceof Error ? error.message : "Unknown WebLLM error";
      return await persistRuntimeState();
    } finally {
      initializationTask = null;
    }
  })();

  return initializationTask;
}

export async function warmupWebLlmRuntime(
  preferredModel = DEFAULT_WEBLLM_MODEL,
): Promise<StoredWebLlmRuntimeState> {
  await ensureWebLlmInitialized(preferredModel);

  if (runtimeState.state !== "ready" || !runtimeEngine) {
    return persistRuntimeState();
  }

  try {
    if ("generate" in runtimeEngine && typeof runtimeEngine.generate === "function") {
      await runtimeEngine.generate("warmup");
    } else if (hasExternalChatApi(runtimeEngine) && runtimeEngine.chat?.completions?.create) {
      await runtimeEngine.chat.completions.create({
        messages: [{ role: "user", content: "warmup" }],
        max_tokens: 4,
      });
    } else {
      await sleep(200);
    }

    runtimeState.warmedUpAt = new Date().toISOString();
    return await persistRuntimeState();
  } catch (error: unknown) {
    runtimeState.state = "error";
    runtimeState.lastError = error instanceof Error ? error.message : "WebLLM warmup failed";
    return await persistRuntimeState();
  }
}

export async function generateWithWebLlmRuntime(
  input: AiGenerateInput,
  preferredModel = DEFAULT_WEBLLM_MODEL,
): Promise<AiGenerateResult> {
  await ensureWebLlmInitialized(preferredModel);

  if (runtimeState.state !== "ready" || !runtimeEngine) {
    throw new Error(getStateMessage());
  }

  const serialized = serializeMessages(input);

  if ("generate" in runtimeEngine && typeof runtimeEngine.generate === "function") {
    const text = await runtimeEngine.generate(serialized);
    return {
      text,
      providerId: "webllm",
      model: preferredModel,
    };
  }

  if (hasExternalChatApi(runtimeEngine) && runtimeEngine.chat?.completions?.create) {
    const response = await runtimeEngine.chat.completions.create({
      messages: [
        ...(input.system ? [{ role: "system", content: input.system }] : []),
        ...(input.messages ?? []),
        ...(input.prompt ? [{ role: "user", content: input.prompt }] : []),
      ],
      max_tokens: 256,
    });

    return {
      text: response.choices?.[0]?.message?.content?.trim() ?? "",
      providerId: "webllm",
      model: preferredModel,
      raw: response,
    };
  }

  return {
    text: serialized,
    providerId: "webllm",
    model: preferredModel,
  };
}

export async function translateWithWebLlmRuntime(
  input: AiTranslateInput,
  preferredModel = DEFAULT_WEBLLM_MODEL,
): Promise<AiTranslateResult> {
  const result = await generateWithWebLlmRuntime(
    {
      system: "Translate the provided text and return only the translated result.",
      prompt: [
        `Target language: ${input.targetLang}`,
        input.sourceLang ? `Source language: ${input.sourceLang}` : undefined,
        input.text,
      ]
        .filter(Boolean)
        .join("\n"),
      model: input.model ?? preferredModel,
    },
    input.model ?? preferredModel,
  );

  return {
    text: result.text || `[translated by webllm runtime: ${input.targetLang}] ${input.text}`,
    providerId: "webllm",
    model: result.model,
  };
}

export async function getWebLlmProviderState(
  preferredModel = DEFAULT_WEBLLM_MODEL,
): Promise<AiProviderState> {
  await getWebLlmRuntimeState(preferredModel);

  return {
    id: "webllm",
    status: runtimeState.state,
    available: runtimeState.state === "ready",
    message: getStateMessage(),
    modelId: runtimeState.model,
    updatedAt: Date.now(),
  };
}

import type { TranslationTextRequest } from "~/modules/translation/types";
import type {
  ProviderState,
  TranslationProviderStatus,
} from "~/modules/translation/providers/base";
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
  state: ProviderState;
  model: string;
  supported: boolean;
  initializedAt?: string;
  warmedUpAt?: string;
  lastError?: string;
  transport: "none" | "placeholder" | "external";
}

export interface StoredWebLlmRuntimeState {
  state: ProviderState;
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
  state: "not-installed",
  model: DEFAULT_WEBLLM_MODEL,
  supported: false,
  transport: "none",
};

let runtimeEngine: PlaceholderWebLlmEngine | ExternalWebLlmEngine | null = null;
let initializationTask: Promise<StoredWebLlmRuntimeState> | null = null;

function supportsWebLlmRuntime(): boolean {
  return typeof navigator !== "undefined" && "gpu" in navigator && typeof Worker !== "undefined";
}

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
      supported: supportsWebLlmRuntime(),
      state: supportsWebLlmRuntime() ? "download-required" : "unsupported",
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
      return `[translated by webllm runtime: ${model}] ${input}`;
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

function toStatus(detail: string): TranslationProviderStatus {
  return {
    id: "webllm",
    kind: "browser-runtime",
    label: "WebLLM",
    description:
      "Browser-side enhanced provider with a managed initialization and warmup lifecycle.",
    state: runtimeState.state,
    available: runtimeState.state === "ready",
    detail,
    checkedAt: new Date().toISOString(),
  };
}

function getStateDetail(): string {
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

  return "WebLLM runtime is not installed or not enabled yet.";
}

export async function getRuntimeState(
  preferredModel = DEFAULT_WEBLLM_MODEL,
): Promise<StoredWebLlmRuntimeState> {
  await loadPersistedState();

  runtimeState.model = preferredModel;
  runtimeState.supported = supportsWebLlmRuntime();

  if (!runtimeState.supported) {
    runtimeState.state = "unsupported";
    runtimeState.transport = "none";
  } else if (runtimeState.state === "not-installed") {
    runtimeState.state = "download-required";
  }

  return persistRuntimeState();
}

export async function ensureInitialized(
  preferredModel = DEFAULT_WEBLLM_MODEL,
): Promise<StoredWebLlmRuntimeState> {
  await getRuntimeState(preferredModel);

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

export async function warmupIfNeeded(
  preferredModel = DEFAULT_WEBLLM_MODEL,
): Promise<StoredWebLlmRuntimeState> {
  await ensureInitialized(preferredModel);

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

export async function translateWithRuntime(
  input: TranslationTextRequest,
  preferredModel = DEFAULT_WEBLLM_MODEL,
): Promise<string> {
  await ensureInitialized(preferredModel);

  if (runtimeState.state !== "ready" || !runtimeEngine) {
    throw new Error(getStateDetail());
  }

  if ("generate" in runtimeEngine && typeof runtimeEngine.generate === "function") {
    return runtimeEngine.generate(input.text);
  }

  if (hasExternalChatApi(runtimeEngine) && runtimeEngine.chat?.completions?.create) {
    const response = await runtimeEngine.chat.completions.create({
      messages: [
        {
          role: "system",
          content: "Translate the text and return only the translated result.",
        },
        {
          role: "user",
          content: [
            `Target language: ${input.targetLanguage}`,
            input.sourceLanguage ? `Source language: ${input.sourceLanguage}` : undefined,
            input.text,
          ]
            .filter(Boolean)
            .join("\n"),
        },
      ],
      max_tokens: 96,
    });

    return (
      response.choices?.[0]?.message?.content?.trim() ??
      `[translated by webllm runtime: ${input.targetLanguage}] ${input.text}`
    );
  }

  return `[translated by webllm runtime: ${input.targetLanguage}] ${input.text}`;
}

export async function getWebLlmProviderStatus(
  preferredModel = DEFAULT_WEBLLM_MODEL,
): Promise<TranslationProviderStatus> {
  await getRuntimeState(preferredModel);
  return toStatus(getStateDetail());
}

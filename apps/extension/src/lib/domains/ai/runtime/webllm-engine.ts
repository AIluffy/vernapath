import {
  MLCEngine,
  type ChatCompletion,
  type ChatCompletionRequest,
  type InitProgressCallback,
  type InitProgressReport,
  type MLCEngineConfig,
} from "@mlc-ai/web-llm";
import { reportSuppressedError } from "~/lib/support/shared/errors";

export type WebLlmEngineInitProgress = InitProgressReport;
export type WebLlmEngineChatCompletionRequest = ChatCompletionRequest;
export type WebLlmEngineChatCompletion = ChatCompletion;

export interface WebLlmEngineDiagnostics {
  gpuVendor?: string;
  maxStorageBufferBindingSize?: number;
}

export interface WebLlmEngineAdapter {
  getLoadedModel(): string | null;
  setInitProgressCallback(callback?: InitProgressCallback): void;
  loadModel(modelId: string): Promise<void>;
  reloadModel(modelId: string): Promise<void>;
  unload(): Promise<void>;
  createChatCompletion(
    request: WebLlmEngineChatCompletionRequest,
  ): Promise<WebLlmEngineChatCompletion>;
  getDiagnostics(): Promise<WebLlmEngineDiagnostics>;
}

class OfficialWebLlmEngineAdapter implements WebLlmEngineAdapter {
  private readonly engine: MLCEngine;
  private loadedModel: string | null = null;

  constructor(engineConfig?: MLCEngineConfig) {
    this.engine = new MLCEngine(engineConfig);
  }

  getLoadedModel(): string | null {
    return this.loadedModel;
  }

  setInitProgressCallback(callback?: InitProgressCallback): void {
    this.engine.setInitProgressCallback(callback ?? (() => undefined));
  }

  async loadModel(modelId: string): Promise<void> {
    await this.reloadModel(modelId);
  }

  async reloadModel(modelId: string): Promise<void> {
    await this.engine.reload(modelId);
    this.loadedModel = modelId;
  }

  async unload(): Promise<void> {
    await this.engine.unload();
    this.loadedModel = null;
  }

  async createChatCompletion(
    request: WebLlmEngineChatCompletionRequest,
  ): Promise<WebLlmEngineChatCompletion> {
    const response = await this.engine.chat.completions.create({
      ...request,
      stream: false,
    });

    if (Symbol.asyncIterator in response) {
      throw new Error("Streaming chat completions are not supported in the WebLLM adapter.");
    }

    return response;
  }

  async getDiagnostics(): Promise<WebLlmEngineDiagnostics> {
    const [gpuVendor, maxStorageBufferBindingSize] = await Promise.all([
      this.readDiagnostic("GPU vendor", this.engine.getGPUVendor()),
      this.readDiagnostic(
        "max storage buffer binding size",
        this.engine.getMaxStorageBufferBindingSize(),
      ),
    ]);

    return {
      gpuVendor: gpuVendor || undefined,
      maxStorageBufferBindingSize,
    };
  }

  private async readDiagnostic<T>(label: string, task: Promise<T>): Promise<T | undefined> {
    try {
      return await task;
    } catch (error: unknown) {
      reportSuppressedError("webllm-engine", `Failed to read ${label} diagnostic.`, error);
      return undefined;
    }
  }
}

export function createWebLlmEngineAdapter(engineConfig?: MLCEngineConfig): WebLlmEngineAdapter {
  return new OfficialWebLlmEngineAdapter(engineConfig);
}

export function toWebLlmInitProgress(report: InitProgressReport): WebLlmEngineInitProgress {
  return {
    progress: report.progress,
    text: report.text,
    timeElapsed: report.timeElapsed,
  };
}

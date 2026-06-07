import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import {
  dispatchAiProviderTask,
  dispatchAiTranslate,
  dispatchAiTranslateBatch,
} from "../dispatcher";

const mocks = vi.hoisted(() => ({
  dispatchExecutionProviderTask: vi.fn(),
  dispatchExecutionTranslate: vi.fn(),
  dispatchExecutionTranslateBatch: vi.fn(),
}));

vi.mock("~/lib/support/execution-providers/dispatcher", () => ({
  dispatchExecutionProviderTask: mocks.dispatchExecutionProviderTask,
  dispatchExecutionTranslate: mocks.dispatchExecutionTranslate,
  dispatchExecutionTranslateBatch: mocks.dispatchExecutionTranslateBatch,
}));

describe("ai dispatcher", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("maps single-text execution results onto the AI dispatcher contract", async () => {
    mocks.dispatchExecutionTranslate.mockResolvedValue({
      texts: ["[zh-CN] hello"],
      providerId: "ollama",
      transport: "http-api",
      executionHost: "background",
      executionMode: "single",
      model: "llama3.2:3b",
      baseUrl: "http://127.0.0.1:11434",
    });

    const result = await dispatchAiTranslate({
      providerId: "ollama",
      sourceLang: "en",
      targetLang: "zh-CN",
      text: "hello",
      model: "llama3.2:3b",
      baseUrl: "http://127.0.0.1:11434",
      transport: "http-api",
    });

    expect(mocks.dispatchExecutionTranslate).toHaveBeenCalledWith(
      {
        providerId: "ollama",
        sourceLanguage: "en",
        targetLanguage: "zh-CN",
        text: "hello",
      },
      {
        model: "llama3.2:3b",
        baseUrl: "http://127.0.0.1:11434",
        transport: "http-api",
        registryUrl: undefined,
        currentHost: undefined,
      },
    );
    expect(result).toEqual({
      text: "[zh-CN] hello",
      providerId: "ollama",
      model: "llama3.2:3b",
      execution: {
        providerId: "ollama",
        transport: "http-api",
        host: "background",
        model: "llama3.2:3b",
        baseUrl: "http://127.0.0.1:11434",
      },
    });
  });

  it("maps batch execution metadata from the execution dispatcher onto the AI contract", async () => {
    mocks.dispatchExecutionTranslateBatch.mockResolvedValue({
      texts: ["bonjour", "monde"],
      providerId: "gateway",
      transport: "http-api",
      executionHost: "background",
      executionMode: "provider-batch",
      model: "openai/gpt-4.1-mini",
      baseUrl: "https://gateway.example.test/v1",
    });

    const result = await dispatchAiTranslateBatch(
      {
        providerId: "gateway",
        sourceLang: "en",
        targetLang: "fr",
        texts: ["hello", "world"],
        transport: "http-api",
        model: "openai/gpt-4.1-mini",
        baseUrl: "https://gateway.example.test/v1",
      },
      {
        currentHost: "background",
      },
    );

    expect(mocks.dispatchExecutionTranslateBatch).toHaveBeenCalledWith(
      {
        providerId: "gateway",
        sourceLanguage: "en",
        targetLanguage: "fr",
        texts: ["hello", "world"],
      },
      {
        model: "openai/gpt-4.1-mini",
        baseUrl: "https://gateway.example.test/v1",
        transport: "http-api",
        registryUrl: undefined,
        currentHost: "background",
      },
    );
    expect(result).toEqual({
      providerId: "gateway",
      model: "openai/gpt-4.1-mini",
      texts: ["bonjour", "monde"],
      execution: {
        providerId: "gateway",
        transport: "http-api",
        host: "background",
        model: "openai/gpt-4.1-mini",
        baseUrl: "https://gateway.example.test/v1",
      },
    });
  });

  it("converts execution provider status into the AI provider task shape", async () => {
    mocks.dispatchExecutionProviderTask.mockResolvedValue({
      providerId: "gateway",
      executionHost: "background",
      model: "openai/gpt-4.1-mini",
      baseUrl: "https://gateway.example.test/v1",
      status: {
        id: "gateway",
        kind: "remote-service",
        label: "Hosted LLM routing",
        description: "Hosted model routing provider.",
        transport: "http-api",
        state: "ready",
        available: true,
        detail: "Gateway is ready.",
        checkedAt: "2026-04-18T00:00:00.000Z",
      },
    });

    const result = await dispatchAiProviderTask({
      providerId: "gateway",
      task: "provider.get-status",
      model: "openai/gpt-4.1-mini",
      baseUrl: "https://gateway.example.test/v1",
      transport: "http-api",
    });

    expect(mocks.dispatchExecutionProviderTask).toHaveBeenCalledWith(
      "provider.get-status",
      "gateway",
      {
        model: "openai/gpt-4.1-mini",
        baseUrl: "https://gateway.example.test/v1",
        transport: "http-api",
        registryUrl: undefined,
        currentHost: undefined,
      },
    );
    expect(result).toEqual({
      providerId: "gateway",
      state: {
        id: "gateway",
        status: "ready",
        available: true,
        message: "Gateway is ready.",
        modelId: "openai/gpt-4.1-mini",
        updatedAt: Date.parse("2026-04-18T00:00:00.000Z"),
      },
      execution: {
        providerId: "gateway",
        transport: "http-api",
        host: "background",
        model: "openai/gpt-4.1-mini",
        baseUrl: "https://gateway.example.test/v1",
      },
    });
  });
});

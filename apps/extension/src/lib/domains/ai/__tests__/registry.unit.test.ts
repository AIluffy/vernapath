import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const mocks = vi.hoisted(() => ({
  dispatchExecutionProviderTask: vi.fn(),
  listExecutionProvidersByCapability: vi.fn(() => [
    { id: "ollama", executionCapabilities: ["generate-text"] },
    { id: "gateway", executionCapabilities: ["generate-text"] },
    { id: "webllm", executionCapabilities: ["generate-text"] },
  ]),
}));

vi.mock("~/lib/support/execution-providers/dispatcher", () => ({
  dispatchExecutionProviderTask: mocks.dispatchExecutionProviderTask,
  dispatchExecutionTranslate: vi.fn(),
}));

vi.mock("~/lib/support/execution-providers/registry", () => ({
  getExecutionProviderById: vi.fn((providerId: string) => ({
    id: providerId,
    executionCapabilities: ["generate-text"],
  })),
  listExecutionProvidersByCapability: mocks.listExecutionProvidersByCapability,
  normalizeExecutionProviderId: vi.fn((value: string | undefined | null) =>
    value?.trim() ? value.trim() : null,
  ),
}));

import { getAiProviderStates } from "../registry";

describe("ai provider registry", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.listExecutionProvidersByCapability.mockReturnValue([
      { id: "ollama", executionCapabilities: ["generate-text"] },
      { id: "gateway", executionCapabilities: ["generate-text"] },
      { id: "webllm", executionCapabilities: ["generate-text"] },
    ]);
    mocks.dispatchExecutionProviderTask.mockImplementation(
      async (_task: string, providerId: string) => {
        if (providerId === "gateway") {
          throw new Error("gateway status failed");
        }

        return {
          providerId,
          executionHost: "background",
          model: `${providerId}-model`,
          status: {
            id: providerId,
            kind: "local-server",
            label: providerId,
            description: `${providerId} provider`,
            transport: "http-api",
            state: "ready",
            available: true,
            detail: `${providerId} ready`,
            checkedAt: "2026-05-23T00:00:00.000Z",
          },
        };
      },
    );
  });

  it("keeps provider states independent when one status check fails", async () => {
    const states = await getAiProviderStates(["ollama", "gateway", "webllm"]);

    expect(states).toMatchObject([
      {
        id: "ollama",
        status: "ready",
        available: true,
      },
      {
        id: "gateway",
        status: "error",
        available: false,
        message: "gateway status failed",
      },
      {
        id: "webllm",
        status: "ready",
        available: true,
      },
    ]);
  });
});

import type {
  AiGenerateInput,
  AiGenerateResult,
  AiProvider,
  AiProviderState,
  AiTranslateInput,
  AiTranslateResult,
} from "~/lib/domains/ai/types";
import { setStoredAiProviderState } from "~/lib/domains/ai/runtime/model-state";

function createMockState(): AiProviderState {
  return {
    id: "mock",
    status: "ready",
    available: true,
    message: "Always available as the deterministic last-resort AI provider.",
    updatedAt: Date.now(),
  };
}

function serializeInput(input: AiGenerateInput): string {
  return [
    input.system,
    ...(input.messages?.map((message) => `${message.role}: ${message.content}`) ?? []),
    input.prompt,
  ]
    .filter(Boolean)
    .join("\n\n");
}

export const mockAiProvider: AiProvider = {
  id: "mock",
  async isAvailable() {
    return true;
  },
  async getStatus() {
    const state = createMockState();
    await setStoredAiProviderState(state);
    return state;
  },
  async generate(input): Promise<AiGenerateResult> {
    const text =
      input.generation?.responseFormat?.type === "json_object" || input.structured
        ? JSON.stringify({
            provider: "mock",
            note: "Structured output is mocked in this environment.",
            task: input.generation?.kind ?? "general",
            schemaName:
              input.generation?.responseFormat?.type === "json_object"
                ? input.generation.responseFormat.schemaName
                : typeof input.schema === "string"
                  ? input.schema
                  : undefined,
            echo: serializeInput(input),
          })
        : `[mock completion] ${serializeInput(input)}`;

    return {
      text,
      providerId: "mock",
      model: input.model,
    };
  },
  async translate(input: AiTranslateInput): Promise<AiTranslateResult> {
    return {
      text: `[translated: ${input.targetLang}] ${input.text}`,
      providerId: "mock",
      model: input.model,
    };
  },
};

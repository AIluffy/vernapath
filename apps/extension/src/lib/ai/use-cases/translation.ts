import { translateWithAiGateway } from "~/lib/ai/gateway";
import type { AiTranslateInput, AiTranslateResult } from "~/lib/ai/types";

export async function translateWithAiUseCase(input: AiTranslateInput): Promise<AiTranslateResult> {
  const result = await translateWithAiGateway(input);
  return {
    text: result.text,
    providerId: result.providerId,
    model: result.modelId,
  };
}

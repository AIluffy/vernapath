import { isRetryableError, withTimeout } from "~/lib/domains/ai/execution-timeout";
import { createAiModelRef } from "~/lib/domains/ai/model-ref";
import { getFreshHealthSnapshot } from "~/lib/domains/ai/provider-health";
import type {
  AiGatewayExecutionResult,
  AiProviderHealthSnapshot,
  ResolvedAiExecutionConfig,
} from "~/lib/domains/ai/types";

export type GatewayExecutionCandidate = ResolvedAiExecutionConfig & {
  health?: AiProviderHealthSnapshot | null;
};

export function createGatewayExecutionResult(
  fallbackModelId: string,
  result: { providerId: string; model?: string; text: string; raw?: unknown },
): AiGatewayExecutionResult {
  const modelId = result.model ?? fallbackModelId;

  return {
    providerId: result.providerId,
    modelRef: createAiModelRef(result.providerId, modelId),
    modelId,
    text: result.text,
    raw: result.raw,
  };
}

export async function executeWithGatewayFallback<T>(
  candidates: GatewayExecutionCandidate[],
  retryCount: number,
  executeCandidate: (candidate: GatewayExecutionCandidate) => Promise<T>,
): Promise<T> {
  let lastError: unknown;

  for (const candidate of candidates) {
    const health = candidate.health ?? (await getFreshHealthSnapshot(candidate));
    if (health.status !== "ready") {
      lastError = new Error(
        health.error ?? `${candidate.providerLabel} is not ready for ${candidate.modelRef}.`,
      );
      continue;
    }

    const attempts = Math.max(1, retryCount + 1);
    for (let attemptIndex = 0; attemptIndex < attempts; attemptIndex += 1) {
      try {
        return await withTimeout(candidate.timeoutMs, () => executeCandidate(candidate));
      } catch (error: unknown) {
        lastError = error;
        if (!isRetryableError(error) || attemptIndex >= attempts - 1) {
          break;
        }
      }
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error("No AI gateway candidate could complete the request.");
}

export async function executeResolvedProviderWithRetry<T>(
  candidate: ResolvedAiExecutionConfig,
  retryCount: number,
  executeCandidate: (candidate: ResolvedAiExecutionConfig) => Promise<T>,
): Promise<T> {
  const health = await getFreshHealthSnapshot(candidate);
  if (health.status !== "ready") {
    throw new Error(
      health.error ?? `${candidate.providerLabel} is not ready for ${candidate.modelRef}.`,
    );
  }

  const attempts = Math.max(1, retryCount + 1);
  let lastError: unknown;

  for (let attemptIndex = 0; attemptIndex < attempts; attemptIndex += 1) {
    try {
      return await withTimeout(candidate.timeoutMs, () => executeCandidate(candidate));
    } catch (error: unknown) {
      lastError = error;
      if (!isRetryableError(error) || attemptIndex >= attempts - 1) {
        break;
      }
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error("The resolved AI provider could not complete the request.");
}

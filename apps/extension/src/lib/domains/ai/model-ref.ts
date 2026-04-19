import type { AiModelRef } from "~/lib/domains/ai/types";

export interface ParsedAiModelRef {
  providerId: string;
  modelId: string;
}

function normalizeSegment(value: string | undefined): string {
  return value?.trim() ?? "";
}

export function createAiModelRef(providerId: string, modelId: string): AiModelRef {
  const normalizedProviderId = normalizeSegment(providerId);
  const normalizedModelId = normalizeSegment(modelId);
  if (!normalizedProviderId || !normalizedModelId) {
    throw new Error("AI model refs require both providerId and modelId.");
  }

  return `${normalizedProviderId}/${normalizedModelId}` as AiModelRef;
}

export function parseAiModelRef(value: string | undefined | null): ParsedAiModelRef | null {
  const normalizedValue = normalizeSegment(value ?? undefined);
  if (!normalizedValue) {
    return null;
  }

  const separatorIndex = normalizedValue.indexOf("/");
  if (separatorIndex <= 0 || separatorIndex >= normalizedValue.length - 1) {
    return null;
  }

  const providerId = normalizedValue.slice(0, separatorIndex).trim();
  const modelId = normalizedValue.slice(separatorIndex + 1).trim();
  if (!providerId || !modelId) {
    return null;
  }

  return {
    providerId,
    modelId,
  };
}

export function normalizeAiModelRef(value: string | undefined | null): AiModelRef | undefined {
  const parsed = parseAiModelRef(value);
  if (!parsed) {
    return undefined;
  }

  return createAiModelRef(parsed.providerId, parsed.modelId);
}

export function normalizeAiModelRefs(values: readonly (string | undefined | null)[]): AiModelRef[] {
  return values
    .map((value) => normalizeAiModelRef(value))
    .filter(
      (value, index, collection): value is AiModelRef =>
        Boolean(value) && collection.indexOf(value) === index,
    );
}

export function getAiModelRefProviderId(modelRef: string | undefined | null): string | undefined {
  return parseAiModelRef(modelRef)?.providerId;
}

export function getAiModelRefModelId(modelRef: string | undefined | null): string | undefined {
  return parseAiModelRef(modelRef)?.modelId;
}

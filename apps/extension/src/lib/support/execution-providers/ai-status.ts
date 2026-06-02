import type { AiProviderState } from "~/lib/domains/ai/types";
import type { ExecutionProviderStatus } from "./types";
import { inferExecutionProviderDefinition, type ExecutionProviderDefinition } from "./definitions";

export function createExecutionProviderStatus(
  definition: Pick<ExecutionProviderDefinition, "kind" | "meta">,
  input: {
    state: ExecutionProviderStatus["state"];
    available: boolean;
    detail: string;
    checkedAt?: string;
    modelId?: string;
    supportedLanguagePairs?: ExecutionProviderStatus["supportedLanguagePairs"];
    setupRequirements?: ExecutionProviderStatus["setupRequirements"];
    capabilities?: ExecutionProviderStatus["capabilities"];
    activePair?: ExecutionProviderStatus["activePair"];
    cachedLanguagePairs?: ExecutionProviderStatus["cachedLanguagePairs"];
    registryUrl?: string;
    progress?: number;
    progressLabel?: string;
  },
): ExecutionProviderStatus {
  const meta = definition.meta;

  return {
    id: meta.id,
    kind: definition.kind,
    label: meta.label,
    description: meta.description,
    transport: meta.recommendedTransport ?? meta.transport,
    state: input.state,
    available: input.available,
    detail: input.detail,
    checkedAt: input.checkedAt ?? new Date().toISOString(),
    modelId: input.modelId,
    supportedLanguagePairs: input.supportedLanguagePairs,
    setupRequirements: input.setupRequirements ?? meta.setupRequirements,
    capabilities: input.capabilities ?? meta.capabilities,
    activePair: input.activePair,
    cachedLanguagePairs: input.cachedLanguagePairs,
    registryUrl: input.registryUrl,
    progress: input.progress,
    progressLabel: input.progressLabel,
  };
}

export function toExecutionProviderStatusFromAiState(
  state: AiProviderState,
): ExecutionProviderStatus {
  const definition = inferExecutionProviderDefinition({
    id: state.id,
    kind: "remote-service",
    executionCapabilities: ["generate-text"],
  });

  return createExecutionProviderStatus(definition, {
    state: state.status,
    available: state.available,
    detail: state.message ?? `${definition.meta.label} diagnostics are unavailable.`,
    checkedAt: new Date(state.updatedAt).toISOString(),
    modelId: state.modelId,
    supportedLanguagePairs: [{ source: "any", target: "any" }],
  });
}

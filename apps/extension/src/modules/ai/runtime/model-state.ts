import type { AiProviderId, AiProviderState } from "~/modules/ai/types";
import { getExtensionState, updateExtensionState } from "~/modules/storage/state";

type StoredAiProviderStateMap = Partial<Record<AiProviderId, AiProviderState>>;

export async function getStoredAiProviderStates(): Promise<StoredAiProviderStateMap> {
  return (await getExtensionState()).aiProviderStates ?? {};
}

export async function getStoredAiProviderState(
  providerId: AiProviderId,
): Promise<AiProviderState | null> {
  const states = await getStoredAiProviderStates();
  return states[providerId] ?? null;
}

export async function setStoredAiProviderState(state: AiProviderState): Promise<void> {
  const states = await getStoredAiProviderStates();
  await updateExtensionState({
    aiProviderStates: {
      ...states,
      [state.id]: state,
    },
  });
}

export async function clearStoredAiProviderStates(): Promise<void> {
  await updateExtensionState({
    aiProviderStates: undefined,
  });
}

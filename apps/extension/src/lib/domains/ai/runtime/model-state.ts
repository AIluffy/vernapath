import type { AiProviderId, AiProviderState } from "~/lib/domains/ai/types";
import {
  clearAiProviderStateViaProxy,
  shouldProxySharedStateMutation,
  upsertAiProviderStateViaProxy,
} from "~/lib/platform/storage/local";
import { getExtensionState, updateExtensionState } from "~/lib/platform/storage/state";

type StoredAiProviderStateMap = Partial<Record<AiProviderId, AiProviderState>>;

async function getStoredAiProviderStates(): Promise<StoredAiProviderStateMap> {
  return (await getExtensionState()).aiProviderStates ?? {};
}

export async function setStoredAiProviderState(state: AiProviderState): Promise<void> {
  if (shouldProxySharedStateMutation()) {
    await upsertAiProviderStateViaProxy(state);
    return;
  }

  const states = await getStoredAiProviderStates();
  await updateExtensionState({
    aiProviderStates: {
      ...states,
      [state.id]: state,
    },
  });
}

export async function clearStoredAiProviderStates(): Promise<void> {
  if (shouldProxySharedStateMutation()) {
    await clearAiProviderStateViaProxy();
    return;
  }

  await updateExtensionState({
    aiProviderStates: undefined,
  });
}

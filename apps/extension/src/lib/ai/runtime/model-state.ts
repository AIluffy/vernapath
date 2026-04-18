import type { AiProviderId, AiProviderState } from "~/lib/ai/types";
import { sendStorageProxyMessage } from "~/lib/storage/local";
import { getExtensionState, updateExtensionState } from "~/lib/storage/state";

type StoredAiProviderStateMap = Partial<Record<AiProviderId, AiProviderState>>;

function shouldProxySharedStateMutation(): boolean {
  const browserApi = (globalThis as typeof globalThis & { browser?: typeof browser }).browser;
  return (
    typeof document !== "undefined" &&
    (Boolean(browserApi?.runtime?.sendMessage) ||
      Boolean(
        (globalThis as typeof globalThis & { chrome?: { runtime?: { sendMessage?: unknown } } })
          .chrome?.runtime?.sendMessage,
      ))
  );
}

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
  if (shouldProxySharedStateMutation()) {
    await sendStorageProxyMessage({
      type: "storage.local.proxy",
      payload: {
        operation: "extension-state.ai-provider.upsert",
        state,
      },
    });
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
    await sendStorageProxyMessage({
      type: "storage.local.proxy",
      payload: {
        operation: "extension-state.ai-provider.clear",
      },
    });
    return;
  }

  await updateExtensionState({
    aiProviderStates: undefined,
  });
}

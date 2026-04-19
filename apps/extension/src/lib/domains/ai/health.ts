import type { AiHealthStore, AiProviderHealthSnapshot } from "~/lib/domains/ai/types";
import { STORAGE_KEYS } from "~/lib/platform/storage/keys";
import { storageLocalGet, storageLocalSet } from "~/lib/platform/storage/local";

const DEFAULT_AI_HEALTH_STORE: AiHealthStore = {
  providers: {},
};

function normalizeHealthSnapshot(
  snapshot: AiProviderHealthSnapshot | undefined,
): AiProviderHealthSnapshot | undefined {
  if (!snapshot?.providerId?.trim()) {
    return undefined;
  }

  return {
    ...snapshot,
    providerId: snapshot.providerId.trim(),
    checkedAt: snapshot.checkedAt || new Date().toISOString(),
    availableModels:
      snapshot.availableModels
        ?.map((modelId) => modelId.trim())
        .filter(
          (modelId, index, collection) => Boolean(modelId) && collection.indexOf(modelId) === index,
        ) ?? [],
  };
}

function normalizeHealthStore(store: Partial<AiHealthStore> | undefined): AiHealthStore {
  const providers = Object.fromEntries(
    Object.entries(store?.providers ?? {})
      .map(([providerId, snapshot]) => [providerId, normalizeHealthSnapshot(snapshot)])
      .filter(([, snapshot]) => Boolean(snapshot)),
  );

  return {
    providers,
  };
}

export async function getAiHealthStore(): Promise<AiHealthStore> {
  const stored = await storageLocalGet<AiHealthStore>(STORAGE_KEYS.aiHealth);
  return normalizeHealthStore(stored[STORAGE_KEYS.aiHealth] as Partial<AiHealthStore> | undefined);
}

export async function updateAiHealthStore(patch: Partial<AiHealthStore>): Promise<AiHealthStore> {
  const nextStore = normalizeHealthStore({
    ...(await getAiHealthStore()),
    ...patch,
  });

  await storageLocalSet({
    [STORAGE_KEYS.aiHealth]: nextStore,
  });

  return nextStore;
}

export async function getAiProviderHealthSnapshot(
  providerId: string,
): Promise<AiProviderHealthSnapshot | null> {
  return (await getAiHealthStore()).providers[providerId] ?? null;
}

export async function setAiProviderHealthSnapshot(
  snapshot: AiProviderHealthSnapshot,
): Promise<AiHealthStore> {
  const store = await getAiHealthStore();
  const normalized = normalizeHealthSnapshot(snapshot);
  if (!normalized) {
    return store;
  }

  return updateAiHealthStore({
    providers: {
      ...store.providers,
      [normalized.providerId]: normalized,
    },
  });
}

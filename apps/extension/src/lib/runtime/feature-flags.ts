export const MOCK_TRANSLATION_ENABLED = import.meta.env.MODE === "test";

export function isRuntimeProviderEnabled(providerId: string): boolean {
  return MOCK_TRANSLATION_ENABLED || providerId !== "mock";
}

export function filterRuntimeProviderIds<T extends string>(providerIds: readonly T[]): T[] {
  return providerIds.filter((providerId) => isRuntimeProviderEnabled(providerId));
}

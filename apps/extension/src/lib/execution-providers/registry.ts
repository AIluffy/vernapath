import { BUILTIN_EXECUTION_PROVIDERS } from "./catalog";
import type { ExecutionCapability, ExecutionProvider, ExecutionProviderId } from "./types";

const providers = new Map<ExecutionProviderId, ExecutionProvider>();
let builtinsRegistered = false;

function ensureBuiltinExecutionProviders(): void {
  if (builtinsRegistered) {
    return;
  }

  builtinsRegistered = true;
  for (const provider of BUILTIN_EXECUTION_PROVIDERS) {
    registerExecutionProvider(provider);
  }
}

export function registerExecutionProvider(provider: ExecutionProvider): void {
  providers.set(provider.id, provider);
}

export function getExecutionProviderById(
  providerId: ExecutionProviderId,
): ExecutionProvider | null {
  ensureBuiltinExecutionProviders();
  return providers.get(providerId) ?? null;
}

export function getRegisteredExecutionProviders(): ExecutionProvider[] {
  ensureBuiltinExecutionProviders();
  return Array.from(providers.values());
}

export function listExecutionProviderIds(): ExecutionProviderId[] {
  return getRegisteredExecutionProviders().map((provider) => provider.id);
}

export function listExecutionProvidersByCapability(
  capability: ExecutionCapability,
): ExecutionProvider[] {
  return getRegisteredExecutionProviders().filter((provider) =>
    provider.executionCapabilities.includes(capability),
  );
}

export function hasExecutionCapability(
  provider: Pick<ExecutionProvider, "executionCapabilities">,
  capability: ExecutionCapability,
): boolean {
  return provider.executionCapabilities.includes(capability);
}

export function normalizeExecutionProviderId(
  value: string | undefined | null,
): ExecutionProviderId | null {
  if (!value) {
    return null;
  }

  const normalized = value.trim();
  if (!normalized) {
    return null;
  }

  return (
    getRegisteredExecutionProviders().find((provider) => provider.id === normalized)?.id ?? null
  );
}

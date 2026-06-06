import type { TranslationProviderId } from "~/lib/domains/translation/providers/registry";
import type { TranslationProviderContext } from "~/lib/domains/translation-runtime/index.js";
import type { OffscreenTaskResult } from "~/lib/platform/messaging/protocol";
import { requestOffscreenTask } from "~/lib/platform/messaging/rpc";

export type ProviderRuntimeTask = "provider.get-status" | "provider.initialize" | "provider.warmup";

export function runProviderRuntimeTask(
  task: ProviderRuntimeTask,
  providerId: TranslationProviderId,
  providerContext?: Partial<TranslationProviderContext>,
): Promise<OffscreenTaskResult> {
  return requestOffscreenTask({
    task: "execution.provider-task",
    providerId,
    providerTask: task,
    providerContext,
  });
}

export function getProviderRuntimeStatus(
  providerId: TranslationProviderId,
  providerContext?: Partial<TranslationProviderContext>,
): Promise<OffscreenTaskResult> {
  return runProviderRuntimeTask("provider.get-status", providerId, providerContext);
}

export function initializeProviderRuntime(
  providerId: TranslationProviderId,
  providerContext?: Partial<TranslationProviderContext>,
): Promise<OffscreenTaskResult> {
  return runProviderRuntimeTask("provider.initialize", providerId, providerContext);
}

export function warmupProviderRuntime(
  providerId: TranslationProviderId,
  providerContext?: Partial<TranslationProviderContext>,
): Promise<OffscreenTaskResult> {
  return runProviderRuntimeTask("provider.warmup", providerId, providerContext);
}

export function retryWebLlmRuntime(model: string): Promise<OffscreenTaskResult> {
  return requestOffscreenTask({
    task: "webllm.retry",
    model,
  });
}

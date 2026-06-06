import { DEFAULT_WEBLLM_MODEL } from "~/lib/domains/translation/provider-definitions";
import {
  getProviderSettingsEntry,
  getTranslationSettings,
} from "~/lib/domains/translation/settings-store";
import { retryWebLlmRuntime } from "~/lib/platform/messaging/provider-runtime-client";

export async function retryWebLlmOffscreenRuntime(): Promise<void> {
  const settings = await getTranslationSettings();
  const webllmConfig = getProviderSettingsEntry(settings, "webllm");
  await retryWebLlmRuntime(webllmConfig.model ?? DEFAULT_WEBLLM_MODEL);
}

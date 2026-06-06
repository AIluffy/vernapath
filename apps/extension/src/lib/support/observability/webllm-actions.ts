import { DEFAULT_WEBLLM_MODEL } from "~/lib/domains/translation/provider-definitions";
import {
  getProviderSettingsEntry,
  getTranslationSettings,
} from "~/lib/domains/translation/settings-store";
import { retryWebLlmHostRuntime } from "~/lib/platform/messaging/webllm-runtime-client";

export async function retryWebLlmOffscreenRuntime(): Promise<void> {
  const settings = await getTranslationSettings();
  const webllmConfig = getProviderSettingsEntry(settings, "webllm");
  await retryWebLlmHostRuntime(webllmConfig.model ?? DEFAULT_WEBLLM_MODEL);
}

import { requestOffscreenTask } from "~/lib/platform/messaging/rpc";
import { DEFAULT_WEBLLM_MODEL } from "~/lib/domains/translation/provider-definitions";
import {
  getProviderSettingsEntry,
  getTranslationSettings,
} from "~/lib/domains/translation/settings-store";

export async function retryWebLlmOffscreenRuntime(): Promise<void> {
  const settings = await getTranslationSettings();
  const webllmConfig = getProviderSettingsEntry(settings, "webllm");
  await requestOffscreenTask({
    task: "webllm.retry",
    model: webllmConfig.model ?? DEFAULT_WEBLLM_MODEL,
  });
}

import { requestOffscreenTask } from "~/lib/platform/messaging/rpc";
import { getTranslationSettings } from "~/lib/domains/translation/settings-store";

export async function retryWebLlmOffscreenRuntime(): Promise<void> {
  const settings = await getTranslationSettings();
  await requestOffscreenTask({
    task: "webllm.retry",
    model: settings.preferredWebllmModel,
  });
}

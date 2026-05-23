import { requestOffscreenTask } from "~/lib/platform/messaging/rpc";
import { getSettings } from "~/lib/domains/settings/store";

export async function retryWebLlmOffscreenRuntime(): Promise<void> {
  const settings = await getSettings();
  await requestOffscreenTask({
    task: "webllm.retry",
    model: settings.preferredWebllmModel,
  });
}

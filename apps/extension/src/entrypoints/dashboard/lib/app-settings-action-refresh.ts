import type { AppSettingsSummary } from "./app-settings-types";
import { getAppSettingsSummary } from "./app-settings-summary-builder";

export async function refreshAfter(action: () => Promise<void>): Promise<AppSettingsSummary> {
  await action();
  return getAppSettingsSummary();
}

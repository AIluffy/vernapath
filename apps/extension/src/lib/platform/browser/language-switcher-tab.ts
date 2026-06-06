import { getActiveTab } from "~/lib/platform/browser/tabs";

export type FocusLanguageSwitcherTabResult = { status: "focused" } | { status: "missing-tab" };

export async function focusActiveTabForLanguageSwitcher(): Promise<FocusLanguageSwitcherTabResult> {
  const activeTab = await getActiveTab();
  if (!activeTab?.id) {
    return { status: "missing-tab" };
  }

  await browser.tabs.update(activeTab.id, { active: true });
  return { status: "focused" };
}

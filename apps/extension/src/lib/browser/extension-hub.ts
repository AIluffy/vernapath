export const EXTENSION_HUB_ROUTES = ["normal", "settings", "diagnostics", "welcome"] as const;

export type ExtensionHubRoute = (typeof EXTENSION_HUB_ROUTES)[number];

const HUB_PAGE_PATH = "/main.html";
const runtime = browser.runtime as typeof browser.runtime & {
  getURL: (path: string) => string;
};

export function getExtensionHubUrl(route: ExtensionHubRoute = "normal"): string {
  return `${runtime.getURL(HUB_PAGE_PATH)}#/${route}`;
}

export async function openExtensionHub(route: ExtensionHubRoute = "normal"): Promise<void> {
  const baseUrl = runtime.getURL(HUB_PAGE_PATH);
  const targetUrl = getExtensionHubUrl(route);
  const tabs = await browser.tabs.query({});
  const existingTab = tabs.find(
    (tab) => typeof tab.url === "string" && tab.url.startsWith(baseUrl),
  );

  if (existingTab?.id != null) {
    await browser.tabs.update(existingTab.id, {
      active: true,
      url: targetUrl,
    });
    return;
  }

  await browser.tabs.create({
    active: true,
    url: targetUrl,
  });
}

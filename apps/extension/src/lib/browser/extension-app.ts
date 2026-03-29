export const EXTENSION_APP_ROUTES = ["dashboard", "settings", "onboarding"] as const;

export type ExtensionAppRoute = (typeof EXTENSION_APP_ROUTES)[number];

export const DEFAULT_EXTENSION_APP_ROUTE: ExtensionAppRoute = "dashboard";

const APP_PAGE_PATH = "/app.html";
const runtime = browser.runtime as typeof browser.runtime & {
  getURL: (path: string) => string;
};

const routeSet = new Set<string>(EXTENSION_APP_ROUTES);

export function normalizeExtensionAppRoute(value: string | null | undefined): ExtensionAppRoute {
  const candidate = value?.trim().replace(/^\/+/, "");
  if (candidate && routeSet.has(candidate)) {
    return candidate as ExtensionAppRoute;
  }

  return DEFAULT_EXTENSION_APP_ROUTE;
}

export function resolveExtensionAppRouteFromHash(hash: string): ExtensionAppRoute {
  const candidate = hash.replace(/^#\/?/, "").trim();
  return normalizeExtensionAppRoute(candidate);
}

export function getExtensionAppHash(
  route: ExtensionAppRoute = DEFAULT_EXTENSION_APP_ROUTE,
): string {
  return `#/${route}`;
}

export function getExtensionAppUrl(route: ExtensionAppRoute = DEFAULT_EXTENSION_APP_ROUTE): string {
  return `${runtime.getURL(APP_PAGE_PATH)}${getExtensionAppHash(route)}`;
}

export function isExtensionAppUrl(url: string | undefined): boolean {
  return Boolean(url && url.startsWith(runtime.getURL(APP_PAGE_PATH)));
}

export async function openOrFocusExtensionApp(
  route: ExtensionAppRoute = DEFAULT_EXTENSION_APP_ROUTE,
): Promise<void> {
  const baseUrl = runtime.getURL(APP_PAGE_PATH);
  const targetUrl = getExtensionAppUrl(route);
  const tabs = await browser.tabs.query({});
  const existingTab = tabs.find(
    (tab) => typeof tab.url === "string" && tab.url.startsWith(baseUrl),
  );

  if (existingTab?.id != null) {
    if (existingTab.windowId != null) {
      await browser.windows.update(existingTab.windowId, { focused: true });
    }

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

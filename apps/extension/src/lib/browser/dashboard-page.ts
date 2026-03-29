export const DASHBOARD_PAGE_ROUTES = ["dashboard", "settings", "onboarding"] as const;

export type DashboardPageRoute = (typeof DASHBOARD_PAGE_ROUTES)[number];

export const DEFAULT_DASHBOARD_PAGE_ROUTE: DashboardPageRoute = "dashboard";

const DASHBOARD_PAGE_PATH = "/dashboard.html";
const runtime = browser.runtime as typeof browser.runtime & {
  getURL: (path: string) => string;
};

const routeSet = new Set<string>(DASHBOARD_PAGE_ROUTES);

export function normalizeDashboardPageRoute(value: string | null | undefined): DashboardPageRoute {
  const candidate = value?.trim().replace(/^\/+/, "");
  if (candidate && routeSet.has(candidate)) {
    return candidate as DashboardPageRoute;
  }

  return DEFAULT_DASHBOARD_PAGE_ROUTE;
}

export function resolveDashboardPageRouteFromHash(hash: string): DashboardPageRoute {
  const candidate = hash.replace(/^#\/?/, "").trim();
  return normalizeDashboardPageRoute(candidate);
}

export function getDashboardPageHash(
  route: DashboardPageRoute = DEFAULT_DASHBOARD_PAGE_ROUTE,
): string {
  return `#/${route}`;
}

export function getDashboardPageUrl(
  route: DashboardPageRoute = DEFAULT_DASHBOARD_PAGE_ROUTE,
): string {
  return `${runtime.getURL(DASHBOARD_PAGE_PATH)}${getDashboardPageHash(route)}`;
}

export function isDashboardPageUrl(url: string | undefined): boolean {
  return Boolean(url && url.startsWith(runtime.getURL(DASHBOARD_PAGE_PATH)));
}

export async function openOrFocusDashboardPage(
  route: DashboardPageRoute = DEFAULT_DASHBOARD_PAGE_ROUTE,
): Promise<void> {
  const baseUrl = runtime.getURL(DASHBOARD_PAGE_PATH);
  const targetUrl = getDashboardPageUrl(route);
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

export interface BrowserTab {
  id?: number;
  url?: string;
  title?: string;
  windowId?: number;
}

export async function getActiveTab(): Promise<BrowserTab | null> {
  const [tab] = await browser.tabs.query({
    active: true,
    currentWindow: true,
  });

  return tab ?? null;
}

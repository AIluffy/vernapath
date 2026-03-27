export type BrowserFamily = "chromium" | "edge" | "firefox" | "unknown";

export interface BrowserTargetCapabilities {
  family: BrowserFamily;
  supportsOffscreen: boolean;
  supportsSidePanel: boolean;
  supportsBuiltInAi: boolean;
  supportsWebGpu: boolean;
}

export function detectBrowserFamily(): BrowserFamily {
  const ua = navigator.userAgent;
  if (/Firefox/i.test(ua)) {
    return "firefox";
  }
  if (/Edg/i.test(ua)) {
    return "edge";
  }
  if (/Chrome|Chromium/i.test(ua)) {
    return "chromium";
  }

  return "unknown";
}

export function supportsOffscreen(): boolean {
  const chromeApi = (
    globalThis as typeof globalThis & {
      chrome?: { offscreen?: unknown };
    }
  ).chrome;
  return Boolean(chromeApi?.offscreen);
}

export function supportsSidePanel(): boolean {
  return Boolean((browser as typeof browser & { sidePanel?: unknown }).sidePanel);
}

export function supportsBuiltInAi(): boolean {
  return Boolean((navigator as Navigator & { ai?: unknown }).ai);
}

export function supportsWebGpu(): boolean {
  return Boolean((navigator as Navigator & { gpu?: unknown }).gpu);
}

export function getBrowserTargetCapabilities(): BrowserTargetCapabilities {
  return {
    family: detectBrowserFamily(),
    supportsOffscreen: supportsOffscreen(),
    supportsSidePanel: supportsSidePanel(),
    supportsBuiltInAi: supportsBuiltInAi(),
    supportsWebGpu: supportsWebGpu(),
  };
}

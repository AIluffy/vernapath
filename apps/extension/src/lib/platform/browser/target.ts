export type BrowserFamily = "chromium" | "edge" | "firefox" | "unknown";

export interface BrowserTargetCapabilities {
  family: BrowserFamily;
  supportsOffscreen: boolean;
  supportsSidePanel: boolean;
  supportsBuiltInAi: boolean;
  supportsWebGpu: boolean;
  browserNote: string;
  webllmConstraintNote: string;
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
  const family = detectBrowserFamily();
  const offscreen = supportsOffscreen();
  const sidePanel = supportsSidePanel();
  const builtInAi = supportsBuiltInAi();
  const webGpu = supportsWebGpu();

  const browserNote =
    family === "firefox"
      ? "Firefox can run the extension UI, but the current WebLLM path expects Chromium-style offscreen and WebGPU capabilities."
      : family === "edge"
        ? "Edge follows the Chromium capability path here, but actual WebLLM success still depends on local GPU and model support."
        : family === "chromium"
          ? "Chromium-family browsers match the primary runtime path for offscreen host recovery and WebGPU-backed WebLLM."
          : "Unknown browser family detected; capability checks below matter more than the browser label alone.";
  const webllmConstraintNote = !offscreen
    ? "Offscreen host support is unavailable, so the current WebLLM host path cannot be confirmed."
    : !webGpu
      ? "WebGPU is unavailable, so WebLLM may remain unsupported even if the extension itself is otherwise healthy."
      : "Offscreen and WebGPU are both present, so browser capabilities do not currently block the WebLLM path by themselves.";

  return {
    family,
    supportsOffscreen: offscreen,
    supportsSidePanel: sidePanel,
    supportsBuiltInAi: builtInAi,
    supportsWebGpu: webGpu,
    browserNote,
    webllmConstraintNote,
  };
}

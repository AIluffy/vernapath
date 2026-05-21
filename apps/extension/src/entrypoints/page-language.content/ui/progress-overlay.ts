export const PAGE_TRANSLATION_PROGRESS_ROOT_NAME = "page-translation-progress-root";

const RIGHT_EDGE_PROBE_WIDTH_PX = 112;
const TOP_EDGE_TOLERANCE_PX = 2;
const MIN_OBSTRUCTION_WIDTH_PX = 48;
const MIN_OBSTRUCTION_HEIGHT_PX = 8;
const MAX_TOP_OBSTRUCTION_PX = 160;

export interface PageTranslationProgressTopCandidate {
  bottom: number;
  height: number;
  left: number;
  localName: string;
  position: string;
  right: number;
  top: number;
  visible: boolean;
  width: number;
}

export function resolvePageTranslationProgressTopOffset(
  candidates: readonly PageTranslationProgressTopCandidate[],
  viewportWidth: number,
): number {
  const rightEdgeProbeLeft = Math.max(0, viewportWidth - RIGHT_EDGE_PROBE_WIDTH_PX);
  const topObstructionBottom = candidates.reduce((maxBottom, candidate) => {
    if (!isTopObstructionCandidate(candidate, rightEdgeProbeLeft, viewportWidth)) {
      return maxBottom;
    }

    return Math.max(maxBottom, candidate.bottom);
  }, 0);

  return Math.round(Math.min(MAX_TOP_OBSTRUCTION_PX, Math.max(0, topObstructionBottom)));
}

export function readPageTranslationProgressTopOffset(): number {
  if (typeof document === "undefined" || typeof window === "undefined" || !document.body) {
    return 0;
  }

  const candidates = Array.from(document.body.querySelectorAll<HTMLElement>("*"))
    .filter((element) => element.localName !== PAGE_TRANSLATION_PROGRESS_ROOT_NAME)
    .map(createTopCandidate);

  return resolvePageTranslationProgressTopOffset(candidates, window.innerWidth);
}

function createTopCandidate(element: HTMLElement): PageTranslationProgressTopCandidate {
  const rect = element.getBoundingClientRect();
  const style = window.getComputedStyle(element);

  return {
    bottom: rect.bottom,
    height: rect.height,
    left: rect.left,
    localName: element.localName,
    position: style.position,
    right: rect.right,
    top: rect.top,
    visible:
      style.display !== "none" &&
      style.visibility !== "hidden" &&
      style.opacity !== "0" &&
      rect.width > 0 &&
      rect.height > 0,
    width: rect.width,
  };
}

function isTopObstructionCandidate(
  candidate: PageTranslationProgressTopCandidate,
  rightEdgeProbeLeft: number,
  viewportWidth: number,
): boolean {
  if (!candidate.visible) {
    return false;
  }

  if (candidate.position !== "fixed" && candidate.position !== "sticky") {
    return false;
  }

  if (candidate.top > TOP_EDGE_TOLERANCE_PX || candidate.bottom <= TOP_EDGE_TOLERANCE_PX) {
    return false;
  }

  if (candidate.width < MIN_OBSTRUCTION_WIDTH_PX || candidate.height < MIN_OBSTRUCTION_HEIGHT_PX) {
    return false;
  }

  return (
    candidate.right >= rightEdgeProbeLeft ||
    candidate.width >= viewportWidth * 0.45
  );
}

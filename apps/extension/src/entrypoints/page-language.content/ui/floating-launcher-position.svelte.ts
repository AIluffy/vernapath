import { tick } from "svelte";
import {
  clampFloatingLauncherPosition,
  getDefaultFloatingLauncherPosition,
} from "./launcher-helpers";

interface DragState {
  pointerId: number;
  offsetX: number;
  offsetY: number;
  hasMoved: boolean;
  source: HTMLElement | null;
}

interface FloatingLauncherPositionOptions {
  getExpanded: () => boolean;
  closeExpanded: () => void;
}

const VIEWPORT_MARGIN = 16;
const DEFAULT_VIEWPORT_INSET = 48;
const DRAG_THRESHOLD = 4;

export function createFloatingLauncherPositionController(options: FloatingLauncherPositionOptions) {
  let launcherElement = $state<HTMLDivElement | null>(null);
  let launcherX = $state(0);
  let launcherY = $state(0);
  let hasMeasuredPosition = $state(false);
  let dragState = $state<DragState | null>(null);
  let suppressTriggerClick = $state(false);

  const launcherInlineStyle = $derived(
    hasMeasuredPosition ? `position: fixed; left: ${launcherX}px; top: ${launcherY}px;` : undefined,
  );

  function handleDocumentPointerDown(event: PointerEvent) {
    if (!options.getExpanded() || !launcherElement || dragState) {
      return;
    }

    if (event.composedPath().includes(launcherElement)) {
      return;
    }

    options.closeExpanded();
  }

  function clampLauncherPosition(nextX: number, nextY: number) {
    if (!launcherElement) {
      return { x: nextX, y: nextY };
    }

    const { width, height } = launcherElement.getBoundingClientRect();
    return clampFloatingLauncherPosition(
      { x: nextX, y: nextY },
      { width, height },
      { width: window.innerWidth, height: window.innerHeight },
      VIEWPORT_MARGIN,
    );
  }

  function syncLauncherPositionToViewport() {
    if (!hasMeasuredPosition) {
      return;
    }

    const nextPosition = clampLauncherPosition(launcherX, launcherY);
    launcherX = nextPosition.x;
    launcherY = nextPosition.y;
  }

  async function initializeLauncherPosition() {
    if (hasMeasuredPosition || !launcherElement) {
      return;
    }

    await tick();

    if (!launcherElement) {
      return;
    }

    const rect = launcherElement.getBoundingClientRect();
    const nextPosition = getDefaultFloatingLauncherPosition(
      { width: rect.width, height: rect.height },
      { width: window.innerWidth, height: window.innerHeight },
      DEFAULT_VIEWPORT_INSET,
    );
    launcherX = nextPosition.x;
    launcherY = nextPosition.y;
    hasMeasuredPosition = true;
  }

  function startDrag(event: PointerEvent) {
    if (event.button !== 0 || !launcherElement) {
      return;
    }

    if (!hasMeasuredPosition) {
      const rect = launcherElement.getBoundingClientRect();
      launcherX = rect.left;
      launcherY = rect.top;
      hasMeasuredPosition = true;
    }

    const source = event.currentTarget instanceof HTMLElement ? event.currentTarget : null;
    source?.setPointerCapture(event.pointerId);

    dragState = {
      pointerId: event.pointerId,
      offsetX: event.clientX - launcherX,
      offsetY: event.clientY - launcherY,
      hasMoved: false,
      source,
    };

    event.preventDefault();
  }

  function handleDocumentPointerMove(event: PointerEvent) {
    if (!dragState || event.pointerId !== dragState.pointerId) {
      return;
    }

    const nextPosition = clampLauncherPosition(
      event.clientX - dragState.offsetX,
      event.clientY - dragState.offsetY,
    );
    const movedEnough =
      dragState.hasMoved ||
      Math.hypot(nextPosition.x - launcherX, nextPosition.y - launcherY) >= DRAG_THRESHOLD;

    launcherX = nextPosition.x;
    launcherY = nextPosition.y;

    if (movedEnough && !dragState.hasMoved) {
      suppressTriggerClick = true;
      dragState = { ...dragState, hasMoved: true };
    }
  }

  function releaseDrag(event: PointerEvent) {
    if (!dragState || event.pointerId !== dragState.pointerId) {
      return;
    }

    dragState.source?.releasePointerCapture(event.pointerId);
    dragState = null;
  }

  function consumeTriggerClickSuppression(): boolean {
    if (!suppressTriggerClick) {
      return false;
    }

    suppressTriggerClick = false;
    return true;
  }

  function mount() {
    const resizeObserver =
      typeof ResizeObserver !== "undefined" && launcherElement
        ? new ResizeObserver(() => {
            if (!hasMeasuredPosition) {
              return;
            }

            syncLauncherPositionToViewport();
          })
        : null;

    if (resizeObserver && launcherElement) {
      resizeObserver.observe(launcherElement);
    }

    document.addEventListener("pointerdown", handleDocumentPointerDown);
    document.addEventListener("pointermove", handleDocumentPointerMove);
    document.addEventListener("pointerup", releaseDrag);
    document.addEventListener("pointercancel", releaseDrag);
    window.addEventListener("resize", syncLauncherPositionToViewport);
    void initializeLauncherPosition();

    return () => {
      resizeObserver?.disconnect();
      document.removeEventListener("pointerdown", handleDocumentPointerDown);
      document.removeEventListener("pointermove", handleDocumentPointerMove);
      document.removeEventListener("pointerup", releaseDrag);
      document.removeEventListener("pointercancel", releaseDrag);
      window.removeEventListener("resize", syncLauncherPositionToViewport);
    };
  }

  return {
    get dragState() {
      return dragState;
    },
    get launcherElement() {
      return launcherElement;
    },
    set launcherElement(nextElement: HTMLDivElement | null) {
      launcherElement = nextElement;
    },
    get launcherInlineStyle() {
      return launcherInlineStyle;
    },
    consumeTriggerClickSuppression,
    mount,
    startDrag,
    syncLauncherPositionToViewport,
  };
}

export type FloatingLauncherPositionController = ReturnType<
  typeof createFloatingLauncherPositionController
>;

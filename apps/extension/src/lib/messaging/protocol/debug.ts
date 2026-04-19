import type { PageDebugPanelSnapshot } from "./language";

export interface DebugPanelSnapshotMessage {
  type: "debug.panel.snapshot";
  payload?: {
    forceFresh?: boolean;
  };
}

export interface DebugPanelClearPageCachesMessage {
  type: "debug.panel.clear-page-caches";
}

export interface DebugPanelSnapshotResponse {
  ok: true;
  type: "debug.panel.snapshot";
  data: PageDebugPanelSnapshot;
}

export interface DebugPanelClearPageCachesResponse {
  ok: true;
  type: "debug.panel.clear-page-caches";
  data: PageDebugPanelSnapshot;
}

export type DebugMessage = DebugPanelSnapshotMessage | DebugPanelClearPageCachesMessage;

export type DebugResponse = DebugPanelSnapshotResponse | DebugPanelClearPageCachesResponse;

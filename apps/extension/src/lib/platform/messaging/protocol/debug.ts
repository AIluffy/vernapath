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

export interface DebugProviderModelsMessage {
  type: "debug.provider-models";
  payload: {
    providerId: string;
    baseUrl?: string;
  };
}

export interface DebugProviderModelsResponse {
  ok: true;
  type: "debug.provider-models";
  data: {
    providerId: string;
    models: string[];
    detectedModel?: string;
  };
}

export type DebugMessage =
  | DebugPanelSnapshotMessage
  | DebugPanelClearPageCachesMessage
  | DebugProviderModelsMessage;

export type DebugResponse =
  | DebugPanelSnapshotResponse
  | DebugPanelClearPageCachesResponse
  | DebugProviderModelsResponse;

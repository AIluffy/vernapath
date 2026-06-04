import type { AlertMessage } from "./error-display";

export const DEFAULT_TOAST_DURATION_MS = 3_000;
export const MAX_VISIBLE_TOASTS = 3;

export type ToastMessageInput = Pick<AlertMessage, "variant" | "title" | "description"> & {
  durationMs?: number;
};

export type ToastMessage = ToastMessageInput & {
  id: string;
};

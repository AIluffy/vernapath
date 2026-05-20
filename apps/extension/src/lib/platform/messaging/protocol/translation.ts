import type { TranslationRequest } from "~/lib/domains/translation/types";
import type { LanguageOperationPayload } from "./language";

export interface TranslationFallbackMessage {
  type: "translation.fallback";
  payload: TranslationRequest;
}

export interface TranslationFallbackLocalMessage {
  type: "translation.fallback.local";
  payload: TranslationRequest;
}

export interface TranslationRestoreMessage {
  type: "translation.restore";
}

export interface TranslationRestoreLocalMessage {
  type: "translation.restore.local";
}

export interface TranslationFallbackResponse {
  ok: true;
  type: "translation.fallback" | "translation.fallback.local";
  data: LanguageOperationPayload;
}

export interface TranslationRestoreResponse {
  ok: true;
  type: "translation.restore" | "translation.restore.local";
  data: {
    restored: boolean;
  };
}

export type TranslationMessage =
  | TranslationFallbackMessage
  | TranslationFallbackLocalMessage
  | TranslationRestoreMessage
  | TranslationRestoreLocalMessage;

export type TranslationResponse = TranslationFallbackResponse | TranslationRestoreResponse;

import { getLocaleLabel } from "~/lib/domains/language/normalization/locale-matcher";

export interface CommonLanguageOption {
  code: string;
  label: string;
}

export const DEFAULT_TARGET_LANGUAGE_CODES = ["en", "zh-CN", "ja", "ko", "fr", "de", "es"] as const;

export const COMMON_LANGUAGE_OPTIONS: CommonLanguageOption[] = [
  "en",
  "de",
  "es",
  "ja",
  "fr",
  "it",
  "id",
  "zh-CN",
  "pt-BR",
  "pt",
  "ko",
  "tr",
  "ru",
  "hi",
  "da",
  "uk",
].map((code) => ({
  code,
  label: getLocaleLabel(code),
}));

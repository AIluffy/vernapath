import { getLocaleLabel } from "~/lib/domains/language/normalization/locale-matcher";

export interface CommonLanguageOption {
  code: string;
  label: string;
}

export const COMMON_LANGUAGE_OPTIONS: CommonLanguageOption[] = [
  "en",
  "zh-CN",
  "ja",
  "ko",
  "fr",
  "de",
  "es",
].map((code) => ({
  code,
  label: getLocaleLabel(code),
}));

import { describe, expect, it } from "vite-plus/test";

import {
  resolveDefaultTargetLanguage,
  resolveLanguagePreference,
  resolvePageSourceLanguage,
} from "../language-preferences";

describe("language preferences", () => {
  it("uses the detected page language before the configured source language", () => {
    expect(
      resolvePageSourceLanguage(
        {
          pageLang: "fr",
          supportedLanguages: [],
          confidence: 0.8,
        },
        { sourceLanguage: "en" },
      ),
    ).toEqual({
      sourceLanguage: "fr",
      sourceOrigin: "page",
    });
  });

  it("falls back to configured source language when the page language is unavailable", () => {
    expect(resolvePageSourceLanguage(null, { sourceLanguage: "en" })).toEqual({
      sourceLanguage: "en",
      sourceOrigin: "settings",
    });
  });

  it("leaves source language undefined when the page is unknown and settings use auto", () => {
    expect(resolvePageSourceLanguage(null, { sourceLanguage: "auto" })).toEqual({
      sourceLanguage: undefined,
      sourceOrigin: "auto",
    });
  });

  it("infers mother tongue from browser preferences when no stored target exists", () => {
    expect(
      resolveDefaultTargetLanguage(undefined, {
        languages: ["fr-CA", "en-US"],
        language: "fr-CA",
      }),
    ).toEqual({
      targetLanguage: "fr",
      targetOrigin: "browser",
    });

    expect(
      resolveDefaultTargetLanguage(undefined, {
        languages: ["en-US"],
        language: "en-US",
      }),
    ).toEqual({
      targetLanguage: "en",
      targetOrigin: "browser",
    });
  });

  it("falls back to the app default when browser preferences are not common options", () => {
    expect(
      resolveDefaultTargetLanguage(undefined, {
        languages: ["it-IT"],
        language: "it-IT",
      }),
    ).toEqual({
      targetLanguage: "zh-CN",
      targetOrigin: "default",
    });
  });

  it("keeps the stored target language before browser preferences", () => {
    expect(
      resolveDefaultTargetLanguage("ja", {
        languages: ["fr-CA", "en-US"],
        language: "fr-CA",
      }),
    ).toEqual({
      targetLanguage: "ja",
      targetOrigin: "settings",
    });
  });

  it("falls back to browser preferences when the stored mother tongue is unsupported", () => {
    expect(
      resolveDefaultTargetLanguage("not-a-language", {
        languages: ["ja-JP", "en-US"],
        language: "ja-JP",
      }),
    ).toEqual({
      targetLanguage: "ja",
      targetOrigin: "browser",
    });
  });

  it("marks equivalent source and target languages as same-language", () => {
    expect(
      resolveLanguagePreference({
        capability: {
          pageLang: "zh",
          supportedLanguages: [],
          confidence: 0.8,
        },
        settings: {
          sourceLanguage: "en",
          defaultTargetLanguage: "zh-CN",
        },
      }),
    ).toEqual({
      sourceLanguage: "zh",
      sourceOrigin: "page",
      targetLanguage: "zh-CN",
      targetOrigin: "settings",
      sameLanguage: true,
    });
  });
});

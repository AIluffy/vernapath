export interface LocaleDefinition {
  code: string;
  label: string;
  aliases: string[];
  names: string[];
  family: string;
}

export const LOCALE_DEFINITIONS: LocaleDefinition[] = [
  {
    code: "de",
    label: "German",
    aliases: ["de-de", "de_de", "german", "deutsch"],
    names: ["german", "deutsch"],
    family: "latin",
  },
  {
    code: "en",
    label: "English",
    aliases: ["en-us", "en_us", "en-gb", "en_gb", "english"],
    names: ["english", "ingles", "inglês"],
    family: "latin",
  },
  {
    code: "en-US",
    label: "English (US)",
    aliases: ["enus", "en-us", "en_us", "american english"],
    names: ["english us", "english (us)", "american english"],
    family: "latin",
  },
  {
    code: "es",
    label: "Spanish",
    aliases: ["es-es", "es_es", "spanish", "español"],
    names: ["spanish", "español"],
    family: "latin",
  },
  {
    code: "fr",
    label: "French",
    aliases: ["fr-fr", "fr_fr", "french", "français"],
    names: ["french", "français"],
    family: "latin",
  },
  {
    code: "ja",
    label: "Japanese",
    aliases: ["ja-jp", "ja_jp", "jp", "japanese", "日本語"],
    names: ["japanese", "nihongo", "日本語"],
    family: "cjk",
  },
  {
    code: "ko",
    label: "Korean",
    aliases: ["ko-kr", "ko_kr", "kr", "korean", "한국어"],
    names: ["korean", "한국어"],
    family: "cjk",
  },
  {
    code: "pt-BR",
    label: "Portuguese (Brazil)",
    aliases: ["pt-br", "pt_br", "portuguese brazil", "brazilian portuguese"],
    names: ["portuguese", "português", "portuguese (brazil)", "brazil"],
    family: "latin",
  },
  {
    code: "pt-PT",
    label: "Portuguese (Portugal)",
    aliases: ["pt-pt", "pt_pt", "portuguese portugal", "european portuguese"],
    names: ["portuguese portugal", "português portugal"],
    family: "latin",
  },
  {
    code: "zh",
    label: "Chinese",
    aliases: ["zh-cn", "zh_cn", "zh-hans", "zh_hans", "zh-sg", "中文", "chinese"],
    names: ["chinese", "中文", "汉语", "漢語"],
    family: "cjk",
  },
  {
    code: "zh-CN",
    label: "Chinese (Simplified)",
    aliases: [
      "zh-cn",
      "zh_cn",
      "zh-hans",
      "zh_hans",
      "zh-sg",
      "简体",
      "简体中文",
      "chinese simplified",
    ],
    names: ["simplified chinese", "简体", "简体中文"],
    family: "cjk",
  },
  {
    code: "zh-Hans",
    label: "Chinese (Simplified Script)",
    aliases: ["zh-hans", "zh_hans", "hans"],
    names: ["hans", "simplified"],
    family: "cjk",
  },
  {
    code: "zh-Hant",
    label: "Chinese (Traditional)",
    aliases: [
      "zh-hant",
      "zh_hant",
      "zh-tw",
      "zh_tw",
      "zh-hk",
      "zh_hk",
      "繁體",
      "繁体",
      "繁體中文",
      "繁体中文",
      "chinese traditional",
    ],
    names: ["traditional chinese", "繁體", "繁体", "繁體中文", "繁体中文"],
    family: "cjk",
  },
];

export const CANONICAL_LOCALE_CODES = LOCALE_DEFINITIONS.map((definition) => definition.code);

export const LOCALE_LABELS = Object.fromEntries(
  LOCALE_DEFINITIONS.map((definition) => [definition.code, definition.label]),
) as Record<string, string>;

export const LOCALE_NATIVE_LABELS: Record<string, string> = {
  de: "Deutsch",
  en: "English",
  "en-US": "English (US)",
  es: "Español",
  fr: "Français",
  ja: "日本語",
  ko: "한국어",
  "pt-BR": "Português do Brasil",
  "pt-PT": "Português",
  zh: "中文",
  "zh-CN": "简体中文",
  "zh-Hans": "简体中文",
  "zh-Hant": "繁體中文",
};

export const LOCALE_ALIAS_MAP = Object.fromEntries(
  LOCALE_DEFINITIONS.flatMap((definition) => [
    [definition.code.toLowerCase(), definition.code],
    ...definition.aliases.map((alias) => [alias.toLowerCase(), definition.code] as const),
  ]),
) as Record<string, string>;

export const LANGUAGE_NAME_TO_LOCALE = Object.fromEntries(
  LOCALE_DEFINITIONS.flatMap((definition) =>
    definition.names.map((name) => [name.toLowerCase(), definition.code] as const),
  ),
) as Record<string, string>;

export const QUERY_LANGUAGE_KEYS = ["lang", "locale", "hl", "language"] as const;

export const LANGUAGE_SWITCH_PRIORITY = [
  "dom-click",
  "url-path",
  "query-param",
  "hreflang",
  "unknown",
] as const;

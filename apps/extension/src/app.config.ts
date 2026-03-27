export interface ExtensionAppConfig {
  name: string;
  shortName: string;
  description: string;
  version: string;
  defaultSourceLanguage: string;
  defaultTargetLanguage: string;
  pageTitles: {
    popup: string;
    options: string;
    sidepanel: string;
    offscreen: string;
  };
}

const appConfig: ExtensionAppConfig = {
  name: "Page Language Switcher",
  shortName: "Lang Switch",
  description:
    "Prefer a website's native language switcher and only fall back to translation when needed.",
  version: "0.1.0",
  defaultSourceLanguage: "auto",
  defaultTargetLanguage: "en",
  pageTitles: {
    popup: "Language Switcher",
    options: "Language Switcher Settings",
    sidepanel: "Language Assistant",
    offscreen: "Language Switcher Offscreen",
  },
};

export default appConfig;

export interface ExtensionAppConfig {
  name: string;
  shortName: string;
  description: string;
  version: string;
  defaultSourceLanguage: string;
  defaultTargetLanguage: string;
  pageTitles: {
    app: string;
    dashboard: string;
    settings: string;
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
  defaultTargetLanguage: "zh-CN",
  pageTitles: {
    app: "Language Switcher App",
    dashboard: "Language Dashboard",
    settings: "Language Settings",
    offscreen: "Language Switcher Offscreen",
  },
};

export default appConfig;

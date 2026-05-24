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
  name: "VernaPath",
  shortName: "VernaPath",
  description: "Use a site's own language when available, and translate locally only when needed.",
  version: "0.1.0",
  defaultSourceLanguage: "auto",
  defaultTargetLanguage: "zh-CN",
  pageTitles: {
    app: "VernaPath App",
    dashboard: "VernaPath Dashboard",
    settings: "VernaPath Settings",
    offscreen: "VernaPath Offscreen",
  },
};

export default appConfig;

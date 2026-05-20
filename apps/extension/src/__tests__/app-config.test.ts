import { describe, expect, it } from "vite-plus/test";
import appConfig from "../app.config";

describe("extension app config", () => {
  it("defaults new installs to Chinese target language", () => {
    expect(appConfig.defaultTargetLanguage).toBe("zh-CN");
  });
});

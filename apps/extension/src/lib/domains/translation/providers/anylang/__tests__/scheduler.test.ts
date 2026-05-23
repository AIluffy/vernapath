import { describe, expect, it, vi } from "vite-plus/test";

vi.mock("anylang/esm/scheduling", () => ({
  Scheduler: class {
    constructor(readonly translator: { translate: (text: string) => Promise<string> }) {}

    translate(text: string) {
      return this.translator.translate(text);
    }
  },
  SchedulerWithCache: class {
    constructor(
      readonly scheduler: { translate: (text: string) => Promise<string> },
      readonly _cache: unknown,
    ) {}

    translate(text: string) {
      return this.scheduler.translate(text);
    }
  },
}));

import { createAnylangSchedulerBatchExecutor } from "../scheduler";

describe("anylang scheduler batch executor", () => {
  it("keeps successful translations and falls failed items back to original text", async () => {
    const executor = createAnylangSchedulerBatchExecutor({
      createProviderVariant: () => "test-provider",
    });
    const translator = {
      translate: vi.fn(async (text: string) => {
        if (text === "fail") {
          throw new Error("single item failed");
        }
        return `translated:${text}`;
      }),
    };

    const result = await executor(translator as never, {
      sourceLanguage: "en",
      targetLanguage: "fr",
      texts: ["one", "fail", "two"],
    });

    expect(result).toEqual(["translated:one", "fail", "translated:two"]);
  });
});

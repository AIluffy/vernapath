import { describe, expect, it } from "vite-plus/test";

import { sleep } from "../index";

describe("utils", () => {
  it("sleep resolves through the global timer API", async () => {
    const startedAt = Date.now();

    await sleep(0);

    expect(Date.now()).toBeGreaterThanOrEqual(startedAt);
  });
});

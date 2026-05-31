import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vite-plus/test";

const providerDetailPath = fileURLToPath(new URL("../ProviderDetail.svelte", import.meta.url));
const providerDetailSource = readFileSync(providerDetailPath, "utf8");

function getProviderDetailHeaderSource(): string {
  const start = providerDetailSource.indexOf('<header class="provider-detail-header">');
  const end = providerDetailSource.indexOf("</header>", start);

  if (start < 0 || end < 0) {
    throw new Error("Provider detail header markup was not found.");
  }

  return providerDetailSource.slice(start, end);
}

describe("provider detail header", () => {
  it("renders only the provider title and description", () => {
    const headerSource = getProviderDetailHeaderSource();

    expect(headerSource).toContain("<h2>{item.label}</h2>");
    expect(headerSource).toContain("<p>{item.description}</p>");
    expect(headerSource).not.toContain("StatusBadge");
    expect(headerSource).not.toContain("settings-status-role");
    expect(headerSource).not.toContain("provider-detail-actions");
    expect(headerSource).not.toContain("settings-action-button");
  });
});

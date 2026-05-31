import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vite-plus/test";

const providerDetailPath = fileURLToPath(new URL("../ProviderDetail.svelte", import.meta.url));
const providerWorkspaceSectionPath = fileURLToPath(
  new URL("../ProviderWorkspaceSection.svelte", import.meta.url),
);
const providerDetailSource = readFileSync(providerDetailPath, "utf8");
const providerWorkspaceSectionSource = readFileSync(providerWorkspaceSectionPath, "utf8");

describe("provider detail gateway policy", () => {
  it("does not render the gateway policy module inside provider details", () => {
    expect(providerDetailSource).not.toContain('value="gateway-policy"');
    expect(providerDetailSource).not.toContain("Gateway policy");
    expect(providerDetailSource).not.toContain("AiGatewaySettingsSection");
  });

  it("does not pass gateway policy props through the provider workspace", () => {
    expect(providerWorkspaceSectionSource).not.toContain("providerSettings");
  });
});

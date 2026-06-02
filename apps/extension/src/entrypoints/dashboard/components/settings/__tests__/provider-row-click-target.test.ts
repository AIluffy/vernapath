import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vite-plus/test";

const providerRowPath = fileURLToPath(new URL("../ProviderRow.svelte", import.meta.url));
const appStylesPath = fileURLToPath(
  new URL("../../../../../assets/styles/app.css", import.meta.url),
);

const providerRowSource = readFileSync(providerRowPath, "utf8");
const appStylesSource = readFileSync(appStylesPath, "utf8");

function getCssRule(source: string, selector: string): string {
  const escapedSelector = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = source.match(new RegExp(`${escapedSelector}\\s*\\{(?<body>[\\s\\S]*?)\\n\\s*\\}`));

  return match?.groups?.body ?? "";
}

describe("provider row click target", () => {
  it("keeps radio selection separate from the connect action", () => {
    expect(providerRowSource).toContain("aria-label={providerSelectLabel}");
    expect(providerRowSource).toContain('type="radio"');
    expect(providerRowSource).toContain('class="provider-row-body"');
    expect(providerRowSource).toContain('class="provider-row-action"');
    expect(providerRowSource).toContain('class="provider-row-radio"');
    expect(providerRowSource).toContain("function handleConnectClick(event: MouseEvent)");
    expect(providerRowSource).toContain("event.stopPropagation();");
    expect(providerRowSource).not.toContain('class="provider-row-description"');
    expect(providerRowSource).not.toContain('class="provider-row-badge"');

    expect(getCssRule(appStylesSource, ".provider-row")).toContain("relative");
    expect(getCssRule(appStylesSource, ".provider-row")).toContain(
      "grid-cols-[minmax(0,1fr)_auto]",
    );
    expect(getCssRule(appStylesSource, ".provider-row-body")).toContain("cursor-pointer");
    expect(getCssRule(appStylesSource, ".provider-row-radio")).toContain("rounded-full");
    expect(getCssRule(appStylesSource, ".provider-row-connect")).toContain("z-10");
  });

  it("supports disabled provider selection with a visible reason", () => {
    expect(providerRowSource).toContain("selectable = true");
    expect(providerRowSource).toContain("disabledReason");
    expect(providerRowSource).toContain("disabled={!selectable}");
    expect(providerRowSource).toContain("data-disabled={!selectable}");
    expect(providerRowSource).toContain("provider-row-disabled-reason");
    expect(providerRowSource).toContain("selectable && !selected");

    expect(getCssRule(appStylesSource, '.provider-row[data-disabled="true"]')).toContain(
      "opacity-70",
    );
    expect(getCssRule(appStylesSource, ".provider-row-disabled-reason")).toContain("col-span-full");
  });
});

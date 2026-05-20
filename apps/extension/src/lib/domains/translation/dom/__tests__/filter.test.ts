import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

import { createPageTranslationNodeFilter } from "../filter";

class TestShadowRoot {}

interface FakeElementInput {
  editable?: boolean;
  root?: unknown;
}

function createFakeElement(input: FakeElementInput = {}): Element {
  return {
    isContentEditable: input.editable ?? false,
    closest: vi.fn(() => null),
    getRootNode: vi.fn(() => input.root ?? {}),
    matches: vi.fn(() => false),
  } as unknown as Element;
}

function createFakeTextNode(text: string, parentElement = createFakeElement()): Text {
  return {
    nodeType: Node.TEXT_NODE,
    nodeValue: text,
    parentElement,
  } as unknown as Text;
}

describe("createPageTranslationNodeFilter", () => {
  beforeEach(() => {
    vi.stubGlobal("Node", {
      ELEMENT_NODE: 1,
      ATTRIBUTE_NODE: 2,
      TEXT_NODE: 3,
    });
    vi.stubGlobal("ShadowRoot", TestShadowRoot);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("accepts prose paragraph text nodes used by mdBook content pages", () => {
    const filter = createPageTranslationNodeFilter();
    const rustBookParagraph =
      "The Rust programming language has come a long way in a few short years, from its creation and incubation by a small and nascent community of enthusiasts, to becoming one of the most loved and in-demand programming languages in the world.";

    expect(rustBookParagraph.length).toBeGreaterThan(160);
    expect(filter(createFakeTextNode(rustBookParagraph))).toBe(true);
  });

  it("honors an explicit maximum text length override", () => {
    const filter = createPageTranslationNodeFilter({ maxTextLength: 20 });

    expect(filter(createFakeTextNode("This sentence is longer than the configured limit."))).toBe(
      false,
    );
  });
});

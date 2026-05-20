import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

import { createDomTranslatorEngine } from "../domtranslator-engine";

class TestShadowRoot {}

class TestTextNode {
  readonly nodeType = Node.TEXT_NODE;
  parentElement: TestElement | null = null;
  parentNode: TestElement | null = null;

  constructor(public nodeValue: string) {}

  getRootNode(): unknown {
    return testDocument;
  }
}

class TestElement {
  readonly nodeType = Node.ELEMENT_NODE;
  readonly nodeName: string;
  readonly attributes: Attr[] = [];
  readonly shadowRoot = null;
  parentElement: TestElement | null = null;
  parentNode: TestElement | null = null;
  isContentEditable = false;

  constructor(
    tagName: string,
    public childNodes: Array<TestElement | TestTextNode> = [],
  ) {
    this.nodeName = tagName.toUpperCase();
    for (const child of childNodes) {
      child.parentElement = this;
      child.parentNode = this;
    }
  }

  matches(): boolean {
    return false;
  }

  closest(): Element | null {
    return null;
  }

  getRootNode(): unknown {
    return testDocument;
  }

  getBoundingClientRect(): DOMRect {
    return {
      bottom: 24,
      height: 24,
      left: 0,
      right: 320,
      top: 0,
      width: 320,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    } as DOMRect;
  }

  contains(node: Node): boolean {
    if (node === (this as unknown as Node)) {
      return true;
    }

    return this.childNodes.some((child) => {
      if (child === (node as unknown)) {
        return true;
      }

      return child instanceof TestElement && child.contains(node);
    });
  }
}

const testDocument = {
  body: null as TestElement | null,
  documentElement: {
    clientHeight: 768,
    clientWidth: 1024,
  },
  createTreeWalker(root: Node) {
    const nodes = flattenNodes(root);
    let index = 0;

    return {
      currentNode: nodes[0] ?? root,
      nextNode() {
        index += 1;
        return nodes[index] ?? null;
      },
    };
  },
};

function flattenNodes(root: Node): Node[] {
  const nodes: Node[] = [root];

  if (root instanceof TestElement) {
    for (const child of root.childNodes) {
      nodes.push(...flattenNodes(child as unknown as Node));
    }
  }

  return nodes;
}

describe("createDomTranslatorEngine", () => {
  beforeEach(() => {
    vi.stubGlobal("Node", {
      ELEMENT_NODE: 1,
      ATTRIBUTE_NODE: 2,
      TEXT_NODE: 3,
    });
    vi.stubGlobal("NodeFilter", { SHOW_ALL: -1 });
    vi.stubGlobal("Element", TestElement);
    vi.stubGlobal("ShadowRoot", TestShadowRoot);
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        observe = vi.fn();
        unobserve = vi.fn();
      },
    );
    vi.stubGlobal(
      "MutationObserver",
      class {
        observe = vi.fn();
        disconnect = vi.fn();
      },
    );
    vi.stubGlobal("document", testDocument);
    vi.stubGlobal("window", {
      innerHeight: 768,
      innerWidth: 1024,
    });
  });

  afterEach(() => {
    testDocument.body = null;
    vi.unstubAllGlobals();
  });

  it("translates currently visible nodes before returning when lazy scheduling is enabled", async () => {
    const textNode = new TestTextNode("Foreword");
    const root = new TestElement("main", [textNode]);
    testDocument.body = root;

    const result = await createDomTranslatorEngine().translate({
      root: root as unknown as Element,
      lazy: true,
      resolveTranslations: async (texts) =>
        new Map(texts.map((text) => [text, `translated ${text}`])),
    });

    expect(result.translatedNodes).toBe(1);
    expect(textNode.nodeValue).toBe("translated Foreword");
  });

  it("translates currently visible nodes before returning when persistent lazy scheduling is enabled", async () => {
    const textNode = new TestTextNode("Foreword");
    const root = new TestElement("main", [textNode]);
    testDocument.body = root;

    const result = await createDomTranslatorEngine().translate({
      root: root as unknown as Element,
      lazy: true,
      persistent: true,
      resolveTranslations: async (texts) =>
        new Map(texts.map((text) => [text, `translated ${text}`])),
    });

    expect(result.translatedNodes).toBe(1);
    expect(textNode.nodeValue).toBe("translated Foreword");
  });

  it("keeps resolver failures from escaping as unhandled lazy translation promises", async () => {
    const textNode = new TestTextNode("Foreword");
    const root = new TestElement("main", [textNode]);
    testDocument.body = root;

    const result = await createDomTranslatorEngine().translate({
      root: root as unknown as Element,
      lazy: true,
      resolveTranslations: async () => {
        throw new Error("No reachable LM Studio server detected at http://localhost:1234/v1.");
      },
    });

    expect(result.translatedNodes).toBe(0);
    expect(result.mutations).toEqual([]);
    expect(textNode.nodeValue).toBe("Foreword");
  });
});

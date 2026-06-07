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
    private readonly rect: Partial<DOMRect> = {},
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
    const top = this.rect.top ?? 0;
    const left = this.rect.left ?? 0;
    const width = this.rect.width ?? 320;
    const height = this.rect.height ?? 24;

    return {
      bottom: this.rect.bottom ?? top + height,
      height,
      left,
      right: this.rect.right ?? left + width,
      top,
      width,
      x: this.rect.x ?? left,
      y: this.rect.y ?? top,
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

  it("translates visible nodes before continuing through offscreen page content", async () => {
    const belowFoldTextNode = new TestTextNode("Below fold");
    const visibleTextNode = new TestTextNode("Visible lead");
    const belowFold = new TestElement("p", [belowFoldTextNode], { top: 1200 });
    const visible = new TestElement("p", [visibleTextNode], { top: 0 });
    const root = new TestElement("main", [belowFold, visible]);
    const resolveCalls: string[][] = [];
    testDocument.body = root;

    const result = await createDomTranslatorEngine().translate({
      root: root as unknown as Element,
      lazy: true,
      resolveTranslations: async (texts) => {
        resolveCalls.push([...texts]);
        return new Map(texts.map((text) => [text, `translated ${text}`]));
      },
    });

    expect(result.translatedNodes).toBe(2);
    expect(resolveCalls).toEqual([["Visible lead"], ["Below fold"]]);
    expect(visibleTextNode.nodeValue).toBe("translated Visible lead");
    expect(belowFoldTextNode.nodeValue).toBe("translated Below fold");
  });

  it("translates all eligible page nodes when no explicit maxNodes limit is provided", async () => {
    const textNodes = Array.from({ length: 25 }, (_, index) => new TestTextNode(`Block ${index}`));
    const root = new TestElement(
      "main",
      textNodes.map((textNode, index) => new TestElement("p", [textNode], { top: index * 20 })),
    );
    const resolveCalls: string[][] = [];
    testDocument.body = root;

    const result = await createDomTranslatorEngine().translate({
      root: root as unknown as Element,
      resolveTranslations: async (texts) => {
        resolveCalls.push([...texts]);
        return new Map(texts.map((text) => [text, `translated ${text}`]));
      },
    });

    expect(result.translatedNodes).toBe(25);
    expect(resolveCalls.map((call) => call.length)).toEqual([24, 1]);
    expect(textNodes.at(-1)?.nodeValue).toBe("translated Block 24");
  });

  it("honors explicit maxNodes limits for debug-bounded page translation", async () => {
    const textNodes = Array.from({ length: 3 }, (_, index) => new TestTextNode(`Block ${index}`));
    const root = new TestElement(
      "main",
      textNodes.map((textNode) => new TestElement("p", [textNode])),
    );
    testDocument.body = root;

    const result = await createDomTranslatorEngine().translate({
      root: root as unknown as Element,
      maxNodes: 2,
      resolveTranslations: async (texts) =>
        new Map(texts.map((text) => [text, `translated ${text}`])),
    });

    expect(result.translatedNodes).toBe(2);
    expect(textNodes.map((node) => node.nodeValue)).toEqual([
      "translated Block 0",
      "translated Block 1",
      "Block 2",
    ]);
  });

  it("preserves observable initial batch order while using cursor traversal", async () => {
    const firstTextNode = new TestTextNode("First visible paragraph");
    const secondTextNode = new TestTextNode("Second visible paragraph");
    const asideTextNode = new TestTextNode("Aside text");
    const section = new TestElement("section", [
      new TestElement("p", [firstTextNode]),
      new TestElement("p", [secondTextNode]),
    ]);
    const aside = new TestElement("aside", [asideTextNode]);
    const root = new TestElement("main", [section, aside]);
    const resolveCalls: string[][] = [];
    testDocument.body = root;

    const result = await createDomTranslatorEngine().translate({
      root: root as unknown as Element,
      batchSize: 2,
      resolveTranslations: async (texts) => {
        resolveCalls.push([...texts]);
        return new Map(texts.map((text) => [text, `translated ${text}`]));
      },
    });

    expect(result.translatedNodes).toBe(3);
    expect(resolveCalls[0]).toEqual(["First visible paragraph", "Second visible paragraph"]);
  });

  it("reports page translation progress as translatable nodes are rewritten", async () => {
    const firstTextNode = new TestTextNode("Foreword");
    const secondTextNode = new TestTextNode("Introduction");
    const root = new TestElement("main", [firstTextNode, secondTextNode]);
    const progressUpdates: unknown[] = [];
    testDocument.body = root;

    const result = await createDomTranslatorEngine().translate({
      root: root as unknown as Element,
      resolveTranslations: async (texts) =>
        new Map(texts.map((text) => [text, `translated ${text}`])),
      onProgress: (progress) => progressUpdates.push({ ...progress }),
    });

    expect(result.translatedNodes).toBe(2);
    expect(progressUpdates).toEqual([
      {
        state: "running",
        translatedNodes: 0,
        totalNodes: 2,
        percentage: 0,
      },
      {
        state: "running",
        translatedNodes: 1,
        totalNodes: 2,
        percentage: 50,
      },
      {
        state: "complete",
        translatedNodes: 2,
        totalNodes: 2,
        percentage: 100,
      },
    ]);
  });

  it("counts unchanged translated nodes as completed progress", async () => {
    const changedTextNode = new TestTextNode("Foreword");
    const unchangedTextNode = new TestTextNode("Rust");
    const root = new TestElement("main", [changedTextNode, unchangedTextNode]);
    const progressUpdates: unknown[] = [];
    testDocument.body = root;

    const result = await createDomTranslatorEngine().translate({
      root: root as unknown as Element,
      resolveTranslations: async () =>
        new Map([
          ["Foreword", "前言"],
          ["Rust", "Rust"],
        ]),
      onProgress: (progress) => progressUpdates.push({ ...progress }),
    });

    expect(result.translatedNodes).toBe(1);
    expect(changedTextNode.nodeValue).toBe("前言");
    expect(unchangedTextNode.nodeValue).toBe("Rust");
    expect(progressUpdates.at(-1)).toEqual({
      state: "complete",
      translatedNodes: 2,
      totalNodes: 2,
      percentage: 100,
    });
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

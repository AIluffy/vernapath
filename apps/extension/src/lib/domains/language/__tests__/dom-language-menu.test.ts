import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { detectDomLanguageMenu } from "../detection/dom-language-menu";

type FakeAttributes = Record<string, string>;

class FakeElement {
  readonly children: FakeElement[] = [];
  readonly tagName: string;
  className = "";
  id = "";
  innerText: string;
  parentElement: FakeElement | null = null;
  previousElementSibling: FakeElement | null = null;
  textContent: string;

  constructor(
    tagName: string,
    text = "",
    private readonly attributes: FakeAttributes = {},
  ) {
    this.tagName = tagName.toUpperCase();
    this.innerText = text;
    this.textContent = text;
    this.id = attributes.id ?? "";
    this.className = attributes.class ?? "";
  }

  append(...children: FakeElement[]): this {
    for (const child of children) {
      child.parentElement = this;
      child.previousElementSibling = this.children.at(-1) ?? null;
      this.children.push(child);
    }

    return this;
  }

  closest(selector: string): FakeElement | null {
    if (this.matches(selector)) {
      return this;
    }

    for (let current = this.parentElement; current; current = current.parentElement) {
      if (current.matches(selector)) {
        return current;
      }
    }

    return null;
  }

  getAttribute(name: string): string | null {
    return this.attributes[name] ?? null;
  }

  hasAttribute(name: string): boolean {
    return Object.hasOwn(this.attributes, name);
  }

  getRootNode(): unknown {
    return {};
  }

  matches(selector: string): boolean {
    return selector.split(",").some((part) => this.matchesSingle(part.trim()));
  }

  querySelector(selector: string): FakeElement | null {
    return this.querySelectorAll(selector)[0] ?? null;
  }

  querySelectorAll(selector: string): FakeElement[] {
    const results: FakeElement[] = [];
    const visit = (element: FakeElement): void => {
      for (const child of element.children) {
        if (child.matches(selector)) {
          results.push(child);
        }

        visit(child);
      }
    };

    visit(this);
    return results;
  }

  private matchesSingle(selector: string): boolean {
    if (!selector) {
      return false;
    }

    if (selector === this.tagName.toLowerCase()) {
      return true;
    }

    if (selector === "a[href]") {
      return this.tagName === "A" && this.hasAttribute("href");
    }

    if (selector.startsWith("[role=")) {
      return this.getAttribute("role") === selector.slice(7, -2);
    }

    if (selector.startsWith("[") && selector.endsWith("]")) {
      return this.hasAttribute(selector.slice(1, -1));
    }

    return false;
  }
}

class FakeOptionElement extends FakeElement {
  readonly label: string;
  readonly value: string;

  constructor(label: string, value: string, attributes: FakeAttributes = {}) {
    super("option", label, attributes);
    this.label = label;
    this.value = value;
  }
}

class FakeSelectElement extends FakeElement {
  readonly options: FakeOptionElement[] = [];

  append(...children: FakeOptionElement[]): this {
    super.append(...children);
    this.options.push(...children);
    return this;
  }
}

class FakeAnchorElement extends FakeElement {
  readonly href: string;

  constructor(text: string, href: string, attributes: FakeAttributes = {}) {
    super("a", text, { ...attributes, href });
    this.href = href;
  }
}

class FakeDocument {
  baseURI = "https://doc.rust-lang.org/book/foreword.html";

  constructor(private readonly root: FakeElement) {}

  querySelector(selector: string): FakeElement | null {
    return this.root.querySelector(selector);
  }

  querySelectorAll(selector: string): FakeElement[] {
    return this.root.querySelectorAll(selector);
  }
}

function installFakeDomGlobals(): void {
  vi.stubGlobal("CSS", {
    escape: (value: string) => value,
  });
  vi.stubGlobal("HTMLElement", FakeElement);
  vi.stubGlobal("HTMLAnchorElement", FakeAnchorElement);
  vi.stubGlobal("HTMLSelectElement", FakeSelectElement);
}

describe("detectDomLanguageMenu", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("does not treat mdBook table-of-contents links as a language menu", () => {
    installFakeDomGlobals();

    const sidebar = new FakeElement("nav", "", { "aria-label": "Table of contents" }).append(
      new FakeAnchorElement("The Rust Programming Language", "title-page.html"),
      new FakeAnchorElement(
        "An I/O Project: Building a Command Line Program",
        "ch12-00-an-io-project.html",
      ),
      new FakeAnchorElement("Using Box<T> to Point to Data on the Heap", "ch15-01-box.html"),
      new FakeAnchorElement("To panic! or Not to panic!", "ch09-03-to-panic-or-not-to-panic.html"),
    );

    const probe = detectDomLanguageMenu(new FakeDocument(sidebar) as unknown as Document);

    expect(probe.languages).toEqual([]);
    expect(probe.switchMode).toBeUndefined();
    expect(probe.confidence).toBe(0);
  });

  it("does not treat mdBook sidebar links near the theme menu as language options", () => {
    installFakeDomGlobals();

    const root = new FakeElement("div").append(
      new FakeElement("button", "", {
        id: "mdbook-theme-toggle",
        "aria-expanded": "false",
        "aria-haspopup": "true",
      }),
      new FakeElement("nav", "", { "aria-label": "Table of contents" }).append(
        new FakeElement("ol").append(
          new FakeAnchorElement(
            "2. Programming a Guessing Game",
            "ch02-00-guessing-game-tutorial.html",
          ),
          new FakeAnchorElement("4.1. What is Ownership?", "ch04-01-what-is-ownership.html"),
          new FakeAnchorElement(
            "5.2. An Example Program Using Structs",
            "ch05-02-example-structs.html",
          ),
          new FakeAnchorElement(
            "8.3. Storing Keys with Associated Values in Hash Maps",
            "ch08-03-hash-maps.html",
          ),
          new FakeAnchorElement(
            "11.2. Controlling How Tests Are Run",
            "ch11-02-running-tests.html",
          ),
        ),
      ),
    );

    const probe = detectDomLanguageMenu(new FakeDocument(root) as unknown as Document);

    expect(probe.languages).toEqual([]);
    expect(probe.switchMode).toBeUndefined();
    expect(probe.confidence).toBe(0);
  });

  it("ignores the extension launcher when resolving page language menus", () => {
    installFakeDomGlobals();

    const root = new FakeElement("main", "The Rust programming language").append(
      new FakeElement("page-language-switcher-root").append(
        new FakeElement("button", "Switch to", {
          "aria-expanded": "false",
          "aria-haspopup": "menu",
        }),
        new FakeElement("ul", "", { role: "menu" }).append(
          new FakeAnchorElement("English", "#", { role: "menuitem" }),
          new FakeAnchorElement("Français", "#", { role: "menuitem" }),
          new FakeAnchorElement("Deutsch", "#", { role: "menuitem" }),
        ),
      ),
    );

    const probe = detectDomLanguageMenu(new FakeDocument(root) as unknown as Document);

    expect(probe.languages).toEqual([]);
    expect(probe.switchMode).toBeUndefined();
    expect(probe.confidence).toBe(0);
  });

  it("detects an explicit language menu", () => {
    installFakeDomGlobals();

    const root = new FakeElement("div").append(
      new FakeElement("button", "Language", {
        "aria-expanded": "false",
        "aria-haspopup": "menu",
      }),
      new FakeElement("ul", "", { role: "menu" }).append(
        new FakeAnchorElement("English", "/en", { role: "menuitem" }),
        new FakeAnchorElement("Français", "/fr", { role: "menuitem" }),
      ),
    );

    const probe = detectDomLanguageMenu(new FakeDocument(root) as unknown as Document);

    expect(probe.languages).toEqual(["en", "fr"]);
    expect(probe.switchMode).toBe("dom-click");
  });

  it("uses precise locale values before broad localized labels in native selects", () => {
    installFakeDomGlobals();

    const languageSelect = new FakeSelectElement("select").append(
      new FakeOptionElement("English", "/"),
      new FakeOptionElement("Português do Brasil", "/pt-br/"),
      new FakeOptionElement("Português", "/pt-pt/"),
      new FakeOptionElement("简体中文", "/zh-cn/"),
    );
    const root = new FakeElement("starlight-lang-select").append(
      new FakeElement("label").append(languageSelect),
    );

    const probe = detectDomLanguageMenu(new FakeDocument(root) as unknown as Document);
    const metadata = probe.metadata as unknown as {
      languageElementMap: Record<string, string>;
    };

    expect(probe.languages).toEqual(["en", "pt-BR", "pt-PT", "zh-CN"]);
    expect(metadata.languageElementMap["pt-PT"]).toContain("option:nth-of-type(3)");
    expect(probe.languages).not.toContain("pt");
    expect(probe.languages).not.toContain("zh");
  });
});

import {
  createNodesFilter,
  isAttributeNode,
  isElementNode,
  isTextNode,
} from "domtranslator/utils/nodes";
import { normalizeWhitespace } from "~/utils";

export const PAGE_TRANSLATION_ALLOWED_ATTRIBUTES = [
  "title",
  "alt",
  "placeholder",
  "label",
  "aria-label",
] as const;

export const PAGE_TRANSLATION_IGNORED_SELECTORS = [
  "meta",
  "link",
  "script",
  "noscript",
  "style",
  "code",
  "pre",
  "kbd",
  "samp",
  "textarea",
  "input",
  "select",
  "option",
  "page-language-switcher-root",
] as const;

const DEFAULT_MAX_TEXT_LENGTH = 2000;

function resolveOwnerElement(node: Node): Element | null {
  if (isElementNode(node)) {
    return node;
  }

  if (isTextNode(node)) {
    return node.parentElement;
  }

  if (isAttributeNode(node)) {
    return node.ownerElement;
  }

  return null;
}

function isInsideExtensionUi(element: Element): boolean {
  if (element.closest("page-language-switcher-root")) {
    return true;
  }

  const root = element.getRootNode();
  if (!(root instanceof ShadowRoot)) {
    return false;
  }

  const host = root.host;
  return (
    host.matches("page-language-switcher-root") ||
    Boolean(host.closest("page-language-switcher-root"))
  );
}

function isContentEditableElement(element: Element): boolean {
  if ("isContentEditable" in element && element.isContentEditable) {
    return true;
  }

  return Boolean(element.closest("[contenteditable]:not([contenteditable='false'])"));
}

export function createPageTranslationNodeFilter(
  options: {
    minTextLength?: number;
    maxTextLength?: number;
  } = {},
): (node: Node) => boolean {
  const { minTextLength = 3, maxTextLength = DEFAULT_MAX_TEXT_LENGTH } = options;
  const baseFilter = createNodesFilter({
    attributesList: [...PAGE_TRANSLATION_ALLOWED_ATTRIBUTES],
    ignoredSelectors: [...PAGE_TRANSLATION_IGNORED_SELECTORS],
  });

  return (node) => {
    if (!baseFilter(node)) {
      return false;
    }

    if (!isTextNode(node) && !isAttributeNode(node)) {
      return false;
    }

    const ownerElement = resolveOwnerElement(node);
    if (!ownerElement) {
      return false;
    }

    if (isInsideExtensionUi(ownerElement) || isContentEditableElement(ownerElement)) {
      return false;
    }

    const text = normalizeWhitespace(node.nodeValue ?? "");
    return text.length >= minTextLength && text.length <= maxTextLength;
  };
}

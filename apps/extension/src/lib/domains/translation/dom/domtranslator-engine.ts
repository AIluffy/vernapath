import {
  DOMTranslator,
  IntersectionScheduler,
  NodesTranslator,
  PersistentDOMTranslator,
} from "domtranslator";
import { isAttributeNode, isElementNode, isTextNode } from "domtranslator/utils/nodes";
import { normalizeWhitespace } from "~/utils";
import type {
  PageTranslationDomEngine,
  PageTranslationDomSession,
  PageTranslationDomTranslateInput,
  PageTranslationDomTranslateResult,
} from "~/lib/domains/translation/dom/engine";
import { createPageTranslationNodeFilter } from "~/lib/domains/translation/dom/filter";

class ForwardingDomTranslator {
  readonly #translator: DOMTranslator;
  readonly #handleProcessedNode: (node: Node) => void;

  constructor(translator: DOMTranslator, handleProcessedNode: (node: Node) => void) {
    this.#translator = translator;
    this.#handleProcessedNode = handleProcessedNode;
  }

  translate(node: Node, callback?: (node: Node) => void): void {
    this.#translator.translate(node, (processedNode) => {
      this.#handleProcessedNode(processedNode);
      callback?.(processedNode);
    });
  }

  restore(node: Node, callback?: (node: Node) => void): void {
    this.#translator.restore(node, callback);
  }

  update(node: Node, callback?: (node: Node) => void): void {
    this.#translator.update(node, (processedNode) => {
      this.#handleProcessedNode(processedNode);
      callback?.(processedNode);
    });
  }

  has(node: Node): boolean {
    return this.#translator.has(node);
  }

  getState(node: Node) {
    return this.#translator.getState(node);
  }
}

function collectTranslatableNodes(
  root: Element,
  filter: (node: Node) => boolean,
  maxNodes: number,
): Node[] {
  const queue: Node[] = [root];
  const result: Node[] = [];

  while (queue.length > 0 && result.length < maxNodes) {
    const current = queue.shift();
    if (!current) {
      break;
    }

    if (current instanceof Element) {
      for (const attribute of Array.from(current.attributes)) {
        if (result.length >= maxNodes) {
          break;
        }

        if (filter(attribute)) {
          result.push(attribute);
        }
      }

      for (const child of Array.from(current.childNodes)) {
        queue.push(child);
      }
      continue;
    }

    if ((isTextNode(current) || isAttributeNode(current)) && filter(current)) {
      result.push(current);
    }
  }

  return result;
}

function extractNodeText(node: Node): string {
  return normalizeWhitespace(node.nodeValue ?? "");
}

function resolveSchedulerElement(node: Node): Element | null {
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

function getViewportSize(): { height: number; width: number } {
  return {
    height: window.innerHeight || document.documentElement.clientHeight || 0,
    width: window.innerWidth || document.documentElement.clientWidth || 0,
  };
}

function isElementInViewport(element: Element): boolean {
  const { height, width } = getViewportSize();
  if (height <= 0 || width <= 0) {
    return false;
  }

  const rect = element.getBoundingClientRect();
  return rect.bottom > 0 && rect.right > 0 && rect.top < height && rect.left < width;
}

class InitialViewportScheduler {
  #scheduler: IntersectionScheduler | null = null;

  add(node: Node, callback: (node: Node) => void): void {
    const ownerElement = resolveSchedulerElement(node);
    if (ownerElement && isElementInViewport(ownerElement)) {
      callback(node);
      return;
    }

    this.#scheduler ??= new IntersectionScheduler();
    this.#scheduler.add(node, callback);
  }

  remove(node: Node): void {
    this.#scheduler?.remove(node);
  }
}

async function flushPendingTranslations(pendingTranslations: Set<Promise<unknown>>): Promise<void> {
  while (pendingTranslations.size > 0) {
    const currentBatch = Array.from(pendingTranslations);
    await Promise.allSettled(currentBatch);
  }
}

async function resolveTranslationsSafely(
  texts: string[],
  resolver: (texts: string[]) => Promise<Map<string, string>>,
): Promise<Map<string, string>> {
  try {
    return await resolver(texts);
  } catch {
    return new Map();
  }
}

class DomTranslatorSession implements PageTranslationDomSession {
  readonly root: Element;
  readonly persistent: boolean;
  #observeCallback: (() => void) | null;
  #restoreCallback: (() => void) | null;

  constructor(
    root: Element,
    persistent: boolean,
    callbacks: {
      observe: () => void;
      restore: () => void;
    },
  ) {
    this.root = root;
    this.persistent = persistent;
    this.#observeCallback = callbacks.observe;
    this.#restoreCallback = callbacks.restore;
  }

  observe(): void {
    this.#observeCallback?.();
    if (!this.persistent) {
      this.#observeCallback = null;
    }
  }

  async restore(): Promise<void> {
    this.#observeCallback = null;
    this.#restoreCallback?.();
    this.#restoreCallback = null;
  }
}

export function createDomTranslatorEngine(): PageTranslationDomEngine {
  return {
    async translate(
      input: PageTranslationDomTranslateInput,
    ): Promise<PageTranslationDomTranslateResult> {
      const filter = input.filter ?? createPageTranslationNodeFilter();
      const maxNodes = input.maxNodes ?? 24;
      const candidateNodes = collectTranslatableNodes(input.root, filter, maxNodes);
      const candidateTexts = Array.from(
        new Set(candidateNodes.map((node) => extractNodeText(node)).filter(Boolean)),
      );
      const resolveTranslations = (texts: string[]) => input.resolveTranslations(texts);
      const initialTranslations =
        candidateTexts.length > 0
          ? await resolveTranslationsSafely(candidateTexts, resolveTranslations)
          : new Map<string, string>();

      const pendingTranslations = new Set<Promise<unknown>>();
      const mutations: PageTranslationDomTranslateResult["mutations"] = [];
      const translatedNodes = new WeakSet<Node>();
      const nodesTranslator = new NodesTranslator((rawText) => {
        const normalizedText = normalizeWhitespace(rawText);
        const resolvedTranslation =
          initialTranslations.get(normalizedText) ??
          resolveTranslationsSafely([normalizedText], resolveTranslations).then(
            (translations) => translations.get(normalizedText) ?? normalizedText,
          );
        const translationPromise = Promise.resolve(resolvedTranslation);
        pendingTranslations.add(translationPromise);
        void translationPromise
          .finally(() => pendingTranslations.delete(translationPromise))
          .catch(() => undefined);
        return translationPromise;
      });
      const domTranslator = new DOMTranslator(nodesTranslator, {
        filter,
        scheduler: input.lazy ? new InitialViewportScheduler() : undefined,
      });

      const handleProcessedNode = (node: Node) => {
        if (translatedNodes.has(node)) {
          return;
        }

        const state = nodesTranslator.getState(node);
        if (!state?.originalText) {
          return;
        }

        const originalText = normalizeWhitespace(state.originalText);
        const translatedText = normalizeWhitespace(node.nodeValue ?? "");
        if (translatedText === originalText) {
          return;
        }

        translatedNodes.add(node);
        mutations.push({
          originalText,
          translatedText,
        });
      };
      const forwardingTranslator = new ForwardingDomTranslator(domTranslator, handleProcessedNode);
      const runner = input.persistent ? new PersistentDOMTranslator(forwardingTranslator) : null;
      const session = new DomTranslatorSession(input.root, Boolean(input.persistent), {
        observe() {
          if (runner) {
            runner.translate(input.root);
            return;
          }

          domTranslator.translate(input.root, handleProcessedNode);
        },
        restore() {
          if (runner) {
            runner.restore(input.root);
            return;
          }

          domTranslator.restore(input.root);
        },
      });

      session.observe();

      await flushPendingTranslations(pendingTranslations);

      return {
        translatedNodes: mutations.length,
        mutations,
        session,
      };
    },
    async restore(session: PageTranslationDomSession): Promise<void> {
      await session.restore();
    },
  };
}

import {
  DOMTranslator,
  IntersectionScheduler,
  NodesTranslator,
  PersistentDOMTranslator,
} from "domtranslator";
import { isAttributeNode, isTextNode } from "domtranslator/utils/nodes";
import { normalizeWhitespace } from "~/utils";
import type {
  PageTranslationDomEngine,
  PageTranslationDomSession,
  PageTranslationDomTranslateInput,
  PageTranslationDomTranslateResult,
} from "~/lib/translation/dom/engine";
import { createPageTranslationNodeFilter } from "~/lib/translation/dom/filter";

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

async function flushPendingTranslations(pendingTranslations: Set<Promise<unknown>>): Promise<void> {
  while (pendingTranslations.size > 0) {
    const currentBatch = Array.from(pendingTranslations);
    await Promise.allSettled(currentBatch);
  }
}

class DomTranslatorSession implements PageTranslationDomSession {
  readonly root: Element;
  readonly persistent: boolean;
  #restoreCallback: (() => void) | null;

  constructor(root: Element, persistent: boolean, restoreCallback: () => void) {
    this.root = root;
    this.persistent = persistent;
    this.#restoreCallback = restoreCallback;
  }

  async restore(): Promise<void> {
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
      const initialTranslations =
        candidateTexts.length > 0
          ? await input.resolveTranslations(candidateTexts)
          : new Map<string, string>();

      const pendingTranslations = new Set<Promise<unknown>>();
      const mutations: PageTranslationDomTranslateResult["mutations"] = [];
      const translatedNodes = new WeakSet<Node>();
      const nodesTranslator = new NodesTranslator((rawText) => {
        const normalizedText = normalizeWhitespace(rawText);
        const resolvedTranslation =
          initialTranslations.get(normalizedText) ??
          input
            .resolveTranslations([normalizedText])
            .then((translations) => translations.get(normalizedText) ?? normalizedText);
        const translationPromise = Promise.resolve(resolvedTranslation);
        pendingTranslations.add(translationPromise);
        void translationPromise.finally(() => pendingTranslations.delete(translationPromise));
        return translationPromise;
      });
      const domTranslator = new DOMTranslator(nodesTranslator, {
        filter,
        scheduler: input.lazy ? new IntersectionScheduler() : undefined,
      });
      const runner = input.persistent ? new PersistentDOMTranslator(domTranslator) : null;

      const handleProcessedNode = (node: Node) => {
        if (translatedNodes.has(node)) {
          return;
        }

        const state = nodesTranslator.getState(node);
        if (!state?.originalText) {
          return;
        }

        translatedNodes.add(node);
        mutations.push({
          originalText: normalizeWhitespace(state.originalText),
          translatedText: normalizeWhitespace(node.nodeValue ?? ""),
        });
      };

      if (runner) {
        runner.translate(input.root);
      } else {
        domTranslator.translate(input.root, handleProcessedNode);
      }

      await flushPendingTranslations(pendingTranslations);

      if (runner) {
        for (const node of candidateNodes) {
          handleProcessedNode(node);
        }
      }

      const session = new DomTranslatorSession(input.root, Boolean(input.persistent), () => {
        if (runner) {
          runner.restore(input.root);
          return;
        }

        domTranslator.restore(input.root);
      });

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

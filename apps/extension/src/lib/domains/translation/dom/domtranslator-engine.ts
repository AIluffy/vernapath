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
import type { TranslationProgress } from "~/lib/domains/translation/types";
import { createPageTranslationNodeFilter } from "~/lib/domains/translation/dom/filter";
import { reportSuppressedError } from "~/lib/support/shared/errors";

const DEFAULT_TRANSLATION_BATCH_SIZE = 24;

interface ScheduledTranslationNode {
  node: Node;
  callback: (node: Node) => void;
}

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
  maxNodes?: number,
): Node[] {
  const queue: Node[] = [root];
  const result: Node[] = [];
  let cursor = 0;

  while (cursor < queue.length && (maxNodes === undefined || result.length < maxNodes)) {
    const current = queue[cursor];
    cursor += 1;
    if (!current) {
      break;
    }

    if (current instanceof Element) {
      for (let index = 0; index < current.attributes.length; index += 1) {
        const attribute = current.attributes[index] ?? current.attributes.item(index);
        if (!attribute) {
          continue;
        }
        if (maxNodes !== undefined && result.length >= maxNodes) {
          break;
        }

        if (filter(attribute)) {
          result.push(attribute);
        }
      }

      for (let index = 0; index < current.childNodes.length; index += 1) {
        const child = current.childNodes[index] ?? current.childNodes.item(index);
        if (child) {
          queue.push(child);
        }
      }
      continue;
    }

    if ((isTextNode(current) || isAttributeNode(current)) && filter(current)) {
      result.push(current);
    }
  }

  return result;
}

function createNodeSet(nodes: readonly Node[]): WeakSet<Node> {
  const nodeSet = new WeakSet<Node>();
  for (const node of nodes) {
    nodeSet.add(node);
  }

  return nodeSet;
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

class ViewportPriorityBatchScheduler {
  readonly #batchSize: number;
  readonly #visibleQueue: ScheduledTranslationNode[] = [];
  readonly #backgroundQueue: ScheduledTranslationNode[] = [];
  #intersectionScheduler: IntersectionScheduler | null = null;
  #initialFlushComplete = false;

  constructor(batchSize: number) {
    this.#batchSize = Math.max(1, batchSize);
  }

  get initialFlushComplete(): boolean {
    return this.#initialFlushComplete;
  }

  add(node: Node, callback: (node: Node) => void): void {
    if (this.#initialFlushComplete) {
      const ownerElement = resolveSchedulerElement(node);
      if (ownerElement && isElementInViewport(ownerElement)) {
        callback(node);
        return;
      }

      this.#intersectionScheduler ??= new IntersectionScheduler();
      this.#intersectionScheduler.add(node, callback);
      return;
    }

    const ownerElement = resolveSchedulerElement(node);
    const targetQueue =
      ownerElement && isElementInViewport(ownerElement)
        ? this.#visibleQueue
        : this.#backgroundQueue;
    targetQueue.push({ node, callback });
  }

  remove(node: Node): void {
    this.#removeQueuedNode(this.#visibleQueue, node);
    this.#removeQueuedNode(this.#backgroundQueue, node);
    this.#intersectionScheduler?.remove(node);
  }

  async flushInitialBatches(afterBatch: () => Promise<void>): Promise<void> {
    await this.#flushQueue(this.#visibleQueue, afterBatch);
    await this.#flushQueue(this.#backgroundQueue, afterBatch);
    this.#initialFlushComplete = true;
  }

  #removeQueuedNode(queue: ScheduledTranslationNode[], node: Node): void {
    const index = queue.findIndex((entry) => entry.node === node);
    if (index !== -1) {
      queue.splice(index, 1);
    }
  }

  async #flushQueue(
    queue: ScheduledTranslationNode[],
    afterBatch: () => Promise<void>,
  ): Promise<void> {
    while (queue.length > 0) {
      const batch = queue.splice(0, this.#batchSize);
      for (const { node, callback } of batch) {
        callback(node);
      }
      await afterBatch();
    }
  }
}

function scheduleMicrotask(callback: () => void): void {
  if (typeof queueMicrotask === "function") {
    queueMicrotask(callback);
    return;
  }

  void Promise.resolve().then(callback);
}

class BatchedTranslationResolver {
  readonly #resolver: (texts: string[]) => Promise<Map<string, string>>;
  readonly #cache = new Map<string, string>();
  #pending = new Map<string, Array<(value: string) => void>>();
  #flushScheduled = false;

  constructor(resolver: (texts: string[]) => Promise<Map<string, string>>) {
    this.#resolver = resolver;
  }

  translate(rawText: string): Promise<string> {
    const normalizedText = normalizeWhitespace(rawText);
    if (!normalizedText) {
      return Promise.resolve(rawText);
    }

    const cachedTranslation = this.#cache.get(normalizedText);
    if (cachedTranslation !== undefined) {
      return Promise.resolve(cachedTranslation);
    }

    return new Promise((resolve) => {
      const resolvers = this.#pending.get(normalizedText) ?? [];
      resolvers.push(resolve);
      this.#pending.set(normalizedText, resolvers);
      this.#scheduleFlush();
    });
  }

  #scheduleFlush(): void {
    if (this.#flushScheduled) {
      return;
    }

    this.#flushScheduled = true;
    scheduleMicrotask(() => {
      void this.#flush();
    });
  }

  async #flush(): Promise<void> {
    this.#flushScheduled = false;
    const pending = this.#pending;
    this.#pending = new Map();
    const texts = Array.from(pending.keys());
    const translations = await resolveTranslationsSafely(texts, this.#resolver);

    for (const text of texts) {
      const translatedText = translations.get(text) ?? text;
      this.#cache.set(text, translatedText);
      for (const resolve of pending.get(text) ?? []) {
        resolve(translatedText);
      }
    }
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
  } catch (error: unknown) {
    reportSuppressedError(
      "domtranslator-engine",
      "Failed to resolve DOM translation batch.",
      error,
      { textCount: texts.length },
    );
    return new Map();
  }
}

function createTranslationProgress(
  translatedNodes: number,
  totalNodes: number,
  state: TranslationProgress["state"],
): TranslationProgress {
  const normalizedTotal = Math.max(0, totalNodes);
  const normalizedTranslated = Math.min(Math.max(0, translatedNodes), normalizedTotal);

  return {
    state,
    translatedNodes: normalizedTranslated,
    totalNodes: normalizedTotal,
    percentage:
      normalizedTotal === 0 ? 100 : Math.round((normalizedTranslated / normalizedTotal) * 100),
  };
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
      const candidateNodes = collectTranslatableNodes(input.root, filter, input.maxNodes);
      const candidateNodeSet = createNodeSet(candidateNodes);
      const pendingTranslations = new Set<Promise<unknown>>();
      const mutations: PageTranslationDomTranslateResult["mutations"] = [];
      const translatedNodes = new WeakSet<Node>();
      const progressedNodes = new WeakSet<Node>();
      const scheduler = new ViewportPriorityBatchScheduler(
        input.batchSize ?? DEFAULT_TRANSLATION_BATCH_SIZE,
      );
      let progressedNodeCount = 0;
      let latestProgress: TranslationProgress | null = null;
      const emitProgress = (state: TranslationProgress["state"]) => {
        if (!input.onProgress || candidateNodes.length === 0) {
          return;
        }

        const progress = createTranslationProgress(
          progressedNodeCount,
          candidateNodes.length,
          state,
        );
        if (
          latestProgress &&
          latestProgress.state === progress.state &&
          latestProgress.translatedNodes === progress.translatedNodes &&
          latestProgress.totalNodes === progress.totalNodes &&
          latestProgress.percentage === progress.percentage
        ) {
          return;
        }

        latestProgress = progress;
        input.onProgress(progress);
      };
      const markProgressNodeProcessed = (node: Node) => {
        if (!candidateNodeSet.has(node) || progressedNodes.has(node)) {
          return;
        }

        progressedNodes.add(node);
        progressedNodeCount += 1;
        emitProgress(progressedNodeCount >= candidateNodes.length ? "complete" : "running");
      };
      emitProgress("running");
      const translationResolver = new BatchedTranslationResolver((texts) =>
        input.resolveTranslations(texts),
      );

      const nodesTranslator = new NodesTranslator((rawText) => {
        const translationPromise = translationResolver.translate(rawText);
        pendingTranslations.add(translationPromise);
        void translationPromise.then(
          () => pendingTranslations.delete(translationPromise),
          () => pendingTranslations.delete(translationPromise),
        );
        return translationPromise;
      });
      const shouldTranslateNode = (node: Node) =>
        candidateNodeSet.has(node) || (scheduler.initialFlushComplete && filter(node));
      const domTranslator = new DOMTranslator(nodesTranslator, {
        filter: shouldTranslateNode,
        scheduler,
      });

      const handleProcessedNode = (node: Node) => {
        markProgressNodeProcessed(node);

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

      await scheduler.flushInitialBatches(() => flushPendingTranslations(pendingTranslations));
      if (!input.persistent || mutations.length >= candidateNodes.length) {
        emitProgress("complete");
      }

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

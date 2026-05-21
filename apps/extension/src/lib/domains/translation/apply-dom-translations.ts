import { createDomTranslatorEngine } from "~/lib/domains/translation/dom/domtranslator-engine";
import type { PageTranslationDomSession } from "~/lib/domains/translation/dom/engine";
import type { TranslationProgress } from "~/lib/domains/translation/types";

export async function applyDomTranslations(
  root: Element,
  resolver: (texts: string[]) => Promise<Map<string, string>>,
  options: {
    maxNodes?: number;
    batchSize?: number;
    lazy?: boolean;
    persistent?: boolean;
    onSession?: (session: PageTranslationDomSession) => void;
    onProgress?: (progress: TranslationProgress) => void;
  } = {},
) {
  const domEngine = createDomTranslatorEngine();
  const result = await domEngine.translate({
    root,
    ...(options.maxNodes === undefined ? {} : { maxNodes: options.maxNodes }),
    ...(options.batchSize === undefined ? {} : { batchSize: options.batchSize }),
    lazy: options.lazy,
    persistent: options.persistent,
    resolveTranslations: resolver,
    onProgress: options.onProgress,
  });

  options.onSession?.(result.session);
  return result;
}

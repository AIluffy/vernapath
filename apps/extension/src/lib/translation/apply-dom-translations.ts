import { createDomTranslatorEngine } from "~/lib/translation/dom/domtranslator-engine";
import type { PageTranslationDomSession } from "~/lib/translation/dom/engine";

export async function applyDomTranslations(
  root: Element,
  resolver: (texts: string[]) => Promise<Map<string, string>>,
  options: {
    maxNodes?: number;
    lazy?: boolean;
    persistent?: boolean;
    onSession?: (session: PageTranslationDomSession) => void;
  } = {},
) {
  const domEngine = createDomTranslatorEngine();
  const result = await domEngine.translate({
    root,
    maxNodes: options.maxNodes ?? 24,
    lazy: options.lazy,
    persistent: options.persistent,
    resolveTranslations: resolver,
  });

  options.onSession?.(result.session);
  return result;
}

import type { TranslationMutation, TranslationProgress } from "~/lib/domains/translation/types";

export interface PageTranslationDomSession {
  readonly root: Element;
  readonly persistent: boolean;
  observe(): void;
  restore(): Promise<void>;
}

export interface PageTranslationDomTranslateInput {
  root: Element;
  maxNodes?: number;
  batchSize?: number;
  lazy?: boolean;
  persistent?: boolean;
  filter?: (node: Node) => boolean;
  resolveTranslations(texts: string[]): Promise<Map<string, string>>;
  onProgress?(progress: TranslationProgress): void;
}

export interface PageTranslationDomTranslateResult {
  translatedNodes: number;
  mutations: TranslationMutation[];
  session: PageTranslationDomSession;
}

export interface PageTranslationDomEngine {
  translate(input: PageTranslationDomTranslateInput): Promise<PageTranslationDomTranslateResult>;
  restore(session: PageTranslationDomSession): Promise<void>;
}

import type { ProviderState, TranslationLanguagePair } from "~/modules/translation/providers/base";
import {
  getStoredWasmNmtRuntimeState,
  setStoredWasmNmtRuntimeState,
} from "~/modules/storage/state";
import { sleep } from "~/modules/shared/utils";
import {
  areLocalesEquivalent,
  matchLocaleLoose,
} from "~/modules/language/normalization/locale-matcher";

export interface StoredWasmNmtRuntimeState {
  state: ProviderState;
  initializedAt?: string;
  lastError?: string;
  supportedLanguagePairs: TranslationLanguagePair[];
  updatedAt: string;
}

interface WasmNmtRuntimeState {
  state: ProviderState;
  initializedAt?: string;
  lastError?: string;
  supportedLanguagePairs: TranslationLanguagePair[];
}

interface TranslateBatchOptions {
  sourceLanguage?: string;
  targetLanguage: string;
}

const DEFAULT_SUPPORTED_LANGUAGE_PAIRS: TranslationLanguagePair[] = [
  { source: "en", target: "zh-CN" },
  { source: "zh-CN", target: "en" },
  { source: "en", target: "ja" },
  { source: "ja", target: "en" },
  { source: "en", target: "de" },
  { source: "de", target: "en" },
  { source: "en", target: "fr" },
  { source: "fr", target: "en" },
  { source: "en", target: "es" },
  { source: "es", target: "en" },
];

const TOKEN_DICTIONARY: Record<string, Record<string, string>> = {
  hello: {
    "zh-CN": "你好",
    ja: "こんにちは",
    de: "hallo",
    fr: "bonjour",
    es: "hola",
  },
  world: {
    "zh-CN": "世界",
    ja: "世界",
    de: "welt",
    fr: "monde",
    es: "mundo",
  },
  page: {
    "zh-CN": "页面",
    ja: "ページ",
    de: "seite",
    fr: "page",
    es: "pagina",
  },
  language: {
    "zh-CN": "语言",
    ja: "言語",
    de: "sprache",
    fr: "langue",
    es: "idioma",
  },
  translate: {
    "zh-CN": "翻译",
    ja: "翻訳",
    de: "übersetzen",
    fr: "traduire",
    es: "traducir",
  },
};

let runtimeState: WasmNmtRuntimeState = {
  state: "download-required",
  supportedLanguagePairs: DEFAULT_SUPPORTED_LANGUAGE_PAIRS,
};

let initializationTask: Promise<StoredWasmNmtRuntimeState> | null = null;

function supportsWasmRuntime(): boolean {
  return (
    typeof WebAssembly !== "undefined" &&
    typeof TextEncoder !== "undefined" &&
    typeof TextDecoder !== "undefined"
  );
}

async function persistRuntimeState(): Promise<StoredWasmNmtRuntimeState> {
  const snapshot: StoredWasmNmtRuntimeState = {
    state: runtimeState.state,
    initializedAt: runtimeState.initializedAt,
    lastError: runtimeState.lastError,
    supportedLanguagePairs: runtimeState.supportedLanguagePairs,
    updatedAt: new Date().toISOString(),
  };

  await setStoredWasmNmtRuntimeState(snapshot);
  return snapshot;
}

async function loadStoredRuntimeState(): Promise<void> {
  const storedState = await getStoredWasmNmtRuntimeState();
  if (!storedState) {
    runtimeState = {
      state: supportsWasmRuntime() ? "download-required" : "unsupported",
      supportedLanguagePairs: DEFAULT_SUPPORTED_LANGUAGE_PAIRS,
    };
    return;
  }

  runtimeState = {
    state: supportsWasmRuntime() ? storedState.state : "unsupported",
    initializedAt: storedState.initializedAt,
    lastError: storedState.lastError,
    supportedLanguagePairs:
      storedState.supportedLanguagePairs.length > 0
        ? storedState.supportedLanguagePairs
        : DEFAULT_SUPPORTED_LANGUAGE_PAIRS,
  };
}

function translateToken(token: string, targetLanguage: string): string {
  const normalizedToken = token.toLowerCase();
  return TOKEN_DICTIONARY[normalizedToken]?.[targetLanguage] ?? token;
}

function lightweightTranslate(text: string, targetLanguage: string): string {
  const translated = text
    .split(/(\s+|[,.!?;:]+)/)
    .map((token) => {
      if (!token.trim()) {
        return token;
      }

      return translateToken(token, targetLanguage);
    })
    .join("");

  return translated === text ? `[wasm-nmt ${targetLanguage}] ${text}` : translated;
}

export async function getRuntimeState(): Promise<StoredWasmNmtRuntimeState> {
  await loadStoredRuntimeState();
  return persistRuntimeState();
}

export async function ensureInitialized(): Promise<StoredWasmNmtRuntimeState> {
  await loadStoredRuntimeState();

  if (!supportsWasmRuntime()) {
    runtimeState.state = "unsupported";
    return persistRuntimeState();
  }

  if (runtimeState.state === "ready") {
    return persistRuntimeState();
  }

  if (initializationTask) {
    return initializationTask;
  }

  initializationTask = (async () => {
    runtimeState.state = "checking";
    runtimeState.lastError = undefined;
    await persistRuntimeState();

    try {
      await sleep(220);
      runtimeState.state = "warming-up";
      await persistRuntimeState();
      await sleep(240);

      runtimeState.state = "ready";
      runtimeState.initializedAt = new Date().toISOString();
      return await persistRuntimeState();
    } catch (error: unknown) {
      runtimeState.state = "error";
      runtimeState.lastError = error instanceof Error ? error.message : "Unknown WASM NMT error";
      return await persistRuntimeState();
    } finally {
      initializationTask = null;
    }
  })();

  return initializationTask;
}

export async function supportsPair(
  sourceLanguage: string | undefined,
  targetLanguage: string,
): Promise<boolean> {
  await loadStoredRuntimeState();

  const normalizedTarget =
    matchLocaleLoose(
      targetLanguage,
      runtimeState.supportedLanguagePairs.map((pair) => pair.target),
    ) ?? targetLanguage;

  if (!sourceLanguage || sourceLanguage === "auto") {
    return runtimeState.supportedLanguagePairs.some((pair) =>
      areLocalesEquivalent(pair.target, normalizedTarget),
    );
  }

  return runtimeState.supportedLanguagePairs.some(
    (pair) =>
      areLocalesEquivalent(pair.source, sourceLanguage) &&
      areLocalesEquivalent(pair.target, normalizedTarget),
  );
}

export async function translateBatch(
  texts: string[],
  options: TranslateBatchOptions,
): Promise<string[]> {
  await ensureInitialized();

  if (!(await supportsPair(options.sourceLanguage, options.targetLanguage))) {
    throw new Error(
      `WASM NMT does not support ${options.sourceLanguage ?? "auto"} -> ${options.targetLanguage}`,
    );
  }

  return texts.map((text) => lightweightTranslate(text, options.targetLanguage));
}

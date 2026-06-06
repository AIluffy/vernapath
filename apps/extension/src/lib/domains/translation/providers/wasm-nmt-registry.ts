import type { TranslationLanguagePair } from "~/lib/domains/translation-runtime/index.js";
import { COMMON_LANGUAGE_OPTIONS } from "~/lib/domains/language/common-language-options";
import {
  areLocalesEquivalent,
  matchLocaleLoose,
} from "~/lib/domains/language/normalization/locale-matcher";
import type {
  BergamotRegistryConfig,
  BergamotRegistryEntry,
  BergamotRegistryFile,
  BergamotRegistryFileMap,
} from "./wasm-nmt-types";

export const DEFAULT_WASM_NMT_REGISTRY_URL = "https://bergamot.s3.amazonaws.com/models/index.json";
const HUGGING_FACE_BERGAMOT_MODEL_BASE_URL =
  "https://huggingface.co/TiberiuCristianLeon/Bergamot/resolve/main";
const POPUP_ENUMERATED_MODEL_LOCALES = new Set(
  COMMON_LANGUAGE_OPTIONS.map((option) => toPopupModelLocale(option.code)).filter(Boolean),
);

const BASE_MEMORY_MODEL_CONFIG = {
  "bert-train-type-embeddings": true,
  "bert-type-vocab-size": 2,
  "dec-cell": "ssru",
  "dec-cell-base-depth": 2,
  "dec-cell-high-depth": 1,
  "dec-depth": 4,
  "dim-emb": 384,
  "dim-rnn": 1024,
  "enc-cell": "gru",
  "enc-cell-depth": 1,
  "enc-depth": 6,
  "enc-type": "bidirectional",
  "factors-combine": "sum",
  "factors-dim-emb": 0,
  "input-types": [],
  "layer-normalization": false,
  "lemma-dependency": "",
  "lemma-dim-emb": 0,
  "output-omit-bias": false,
  "right-left": false,
  skip: false,
  "transformer-aan-activation": "swish",
  "transformer-aan-depth": 2,
  "transformer-aan-nogate": false,
  "transformer-decoder-autoreg": "rnn",
  "transformer-decoder-dim-ffn": 0,
  "transformer-decoder-ffn-depth": 0,
  "transformer-dim-aan": 2048,
  "transformer-dim-ffn": 1536,
  "transformer-ffn-activation": "relu",
  "transformer-ffn-depth": 2,
  "transformer-guided-alignment-layer": "last",
  "transformer-heads": 8,
  "transformer-no-affine": false,
  "transformer-no-bias": false,
  "transformer-no-projection": false,
  "transformer-pool": false,
  "transformer-postprocess": "dan",
  "transformer-postprocess-emb": "d",
  "transformer-postprocess-top": "",
  "transformer-preprocess": "",
  "transformer-rnn-projection": false,
  "transformer-tied-layers": [],
  "transformer-train-position-embeddings": false,
  type: "transformer",
  ulr: false,
  "ulr-dim-emb": 0,
  "ulr-trainable-transformation": false,
  version: "v1.12.14 2d067af 2024-02-16 11:44:13 -0500",
} satisfies BergamotRegistryConfig;

const BUILT_IN_CHINESE_MODEL_CONFIGS: Record<string, BergamotRegistryConfig> = {
  enzh: {
    ...BASE_MEMORY_MODEL_CONFIG,
    "dim-vocabs": [32_000, 32_000],
    "tied-embeddings": true,
    "tied-embeddings-all": false,
    "tied-embeddings-src": false,
  },
  zhen: {
    ...BASE_MEMORY_MODEL_CONFIG,
    "dim-vocabs": [64_000, 64_000],
    "tied-embeddings": false,
    "tied-embeddings-all": true,
    "tied-embeddings-src": false,
  },
};

const DEFAULT_BASE_MEMORY_MODEL_CONFIG = {
  ...BASE_MEMORY_MODEL_CONFIG,
  "dim-vocabs": [32_000, 32_000],
  "tied-embeddings": true,
  "tied-embeddings-all": false,
  "tied-embeddings-src": false,
} satisfies BergamotRegistryConfig;

interface BuiltInChineseModelFile {
  file: string;
  size: number;
  hash: string;
}

const BUILT_IN_CHINESE_MODEL_FILES: Record<string, Record<string, BuiltInChineseModelFile>> = {
  enzh: {
    model: {
      file: "model.enzh.intgemm.alphas.bin",
      size: 43_849_787,
      hash: "4e5accc141373565ddc8fa1565bceaa8d0c3482a82cab8131c719ebcc6c2157c",
    },
    lex: {
      file: "lex.50.50.enzh.s2t.bin",
      size: 4_485_184,
      hash: "8575d8daa10e2dbff316dcdf8e1ce475357bcc2c92bdc63b736a2d5add22f681",
    },
    srcvocab: {
      file: "srcvocab.enzh.spm",
      size: 806_952,
      hash: "bd9b65504acc6d9726dd281f7defc2adb7c2c22d0688fe2f84697de25197c8c5",
    },
    trgvocab: {
      file: "trgvocab.enzh.spm",
      size: 772_004,
      hash: "aded6993c36e440284d11cec3f6b8aef9c0e43188a772d80be342a713adf223d",
    },
  },
  zhen: {
    model: {
      file: "model.zhen.intgemm.alphas.bin",
      size: 43_977_787,
      hash: "5cd149601802fc8a18124a1c1306144dbbedc058630c4ddb2d53aa76fa9c7c06",
    },
    lex: {
      file: "lex.50.50.zhen.s2t.bin",
      size: 9_219_192,
      hash: "8524dd4c93ffd7f0ae7be32f77a7c14fea7cdbbebe34ea6ad0ec368d5ddd8b13",
    },
    vocab: {
      file: "vocab.zhen.spm",
      size: 1_359_697,
      hash: "dff594318ab7d8b7b60b844ab98ebe6b932ae8045fab15235404c787715965b3",
    },
  },
};

const HUGGING_FACE_SUPPLEMENTAL_MODEL_FILES: Record<string, Record<string, string>> = {
  enja: {
    model: "model.enja.intgemm.alphas.bin",
    lex: "lex.50.50.enja.s2t.bin",
    srcvocab: "srcvocab.enja.spm",
    trgvocab: "trgvocab.enja.spm",
  },
  jaen: {
    model: "model.jaen.intgemm.alphas.bin",
    lex: "lex.50.50.jaen.s2t.bin",
    vocab: "vocab.jaen.spm",
  },
  enko: {
    model: "model.enko.intgemm.alphas.bin",
    lex: "lex.50.50.enko.s2t.bin",
    srcvocab: "srcvocab.enko.spm",
    trgvocab: "trgvocab.enko.spm",
  },
  koen: {
    model: "model.koen.intgemm.alphas.bin",
    lex: "lex.50.50.koen.s2t.bin",
    vocab: "vocab.koen.spm",
  },
};

export function normalizeRegistryUrl(registryUrl?: string): string {
  const normalizedRegistryUrl = registryUrl?.trim();
  return normalizedRegistryUrl || DEFAULT_WASM_NMT_REGISTRY_URL;
}

export function toDisplayLocale(code: string): string {
  return code === "zh" ? "zh-CN" : code;
}

export function toModelLocale(
  code: string | undefined,
  available: readonly string[],
): string | null {
  if (!code) {
    return null;
  }

  const matched = matchLocaleLoose(
    code,
    available.flatMap((candidate) => [candidate, toDisplayLocale(candidate)]),
  );
  if (!matched) {
    return null;
  }

  return matched === "zh-CN" ? "zh" : matched;
}

export function normalizeSupportedPair(pair: TranslationLanguagePair): TranslationLanguagePair {
  return {
    source: toDisplayLocale(pair.source),
    target: toDisplayLocale(pair.target),
  };
}

export function toBergamotPair(pair: TranslationLanguagePair): { from: string; to: string } {
  return {
    from: pair.source === "zh-CN" ? "zh" : pair.source,
    to: pair.target === "zh-CN" ? "zh" : pair.target,
  };
}

export function getBergamotPairKey(pair: { from: string; to: string }): string {
  return `${pair.from}->${pair.to}`;
}

function toPopupModelLocale(code: string): string {
  const [baseLanguage] = code.trim().split(/[-_]/);
  return (baseLanguage ?? "").toLowerCase();
}

function isPopupEnumeratedModelPair(from: string, to: string): boolean {
  const source = toPopupModelLocale(from);
  const target = toPopupModelLocale(to);
  return (
    Boolean(source) &&
    Boolean(target) &&
    source !== target &&
    POPUP_ENUMERATED_MODEL_LOCALES.has(source) &&
    POPUP_ENUMERATED_MODEL_LOCALES.has(target)
  );
}

function createHuggingFaceModelFile(
  modelId: string,
  file: BuiltInChineseModelFile,
): BergamotRegistryFile {
  return {
    name: `${HUGGING_FACE_BERGAMOT_MODEL_BASE_URL}/base-memory/${modelId}/${file.file}`,
    size: file.size,
    expectedSha256Hash: file.hash,
  };
}

function createHuggingFaceRegistryFile(modelId: string, file: string): BergamotRegistryFile {
  return {
    name: `${HUGGING_FACE_BERGAMOT_MODEL_BASE_URL}/base-memory/${modelId}/${file}`,
  };
}

function createBuiltInChineseRegistryEntry(
  modelId: string,
  from: string,
  to: string,
): BergamotRegistryEntry {
  const modelFiles = BUILT_IN_CHINESE_MODEL_FILES[modelId];
  const modelConfig = BUILT_IN_CHINESE_MODEL_CONFIGS[modelId];
  if (!modelFiles || !modelConfig) {
    throw new Error(`Missing built-in Bergamot model metadata for ${modelId}.`);
  }

  const files = Object.fromEntries(
    Object.entries(modelFiles).map(([part, file]) => [
      part,
      createHuggingFaceModelFile(modelId, file),
    ]),
  ) as BergamotRegistryFileMap;

  return {
    from,
    to,
    files: {
      ...files,
      config: modelConfig,
    },
  };
}

function createHuggingFaceSupplementalRegistryEntry(
  modelId: string,
  from: string,
  to: string,
): BergamotRegistryEntry {
  const modelFiles = HUGGING_FACE_SUPPLEMENTAL_MODEL_FILES[modelId];
  if (!modelFiles) {
    throw new Error(`Missing built-in Bergamot model metadata for ${modelId}.`);
  }

  const files = Object.fromEntries(
    Object.entries(modelFiles).map(([part, file]) => [
      part,
      createHuggingFaceRegistryFile(modelId, file),
    ]),
  ) as BergamotRegistryFileMap;

  return {
    from,
    to,
    files: {
      ...files,
      config: DEFAULT_BASE_MEMORY_MODEL_CONFIG,
    },
  };
}

export function getBuiltInSupplementalRegistryEntries(
  registryUrl: string,
): BergamotRegistryEntry[] {
  if (normalizeRegistryUrl(registryUrl) !== DEFAULT_WASM_NMT_REGISTRY_URL) {
    return [];
  }

  return [
    createBuiltInChineseRegistryEntry("enzh", "en", "zh"),
    createBuiltInChineseRegistryEntry("zhen", "zh", "en"),
    createHuggingFaceSupplementalRegistryEntry("enja", "en", "ja"),
    createHuggingFaceSupplementalRegistryEntry("jaen", "ja", "en"),
    createHuggingFaceSupplementalRegistryEntry("enko", "en", "ko"),
    createHuggingFaceSupplementalRegistryEntry("koen", "ko", "en"),
  ];
}

export function dedupeRegistryEntries(
  entries: readonly BergamotRegistryEntry[],
): BergamotRegistryEntry[] {
  return entries.filter(
    (entry, index, collection) =>
      collection.findIndex(
        (candidate) => candidate.from === entry.from && candidate.to === entry.to,
      ) === index,
  );
}

export function dedupePairs(pairs: readonly TranslationLanguagePair[]): TranslationLanguagePair[] {
  return pairs.filter(
    (pair, index, collection) =>
      collection.findIndex(
        (candidate) =>
          areLocalesEquivalent(candidate.source, pair.source) &&
          areLocalesEquivalent(candidate.target, pair.target),
      ) === index,
  );
}

export function isBergamotRegistryFile(value: unknown): value is BergamotRegistryFile {
  return Boolean(
    value && typeof value === "object" && typeof (value as BergamotRegistryFile).name === "string",
  );
}

export function getBergamotRegistryConfig(
  files: BergamotRegistryFileMap,
): BergamotRegistryConfig | undefined {
  const config = files.config;
  if (!config || isBergamotRegistryFile(config) || typeof config !== "object") {
    return undefined;
  }

  return { ...config };
}

export function resolveRegistryEntries(payload: unknown): BergamotRegistryEntry[] {
  if (Array.isArray(payload)) {
    return payload
      .filter(
        (entry): entry is BergamotRegistryEntry =>
          typeof entry === "object" &&
          entry !== null &&
          typeof (entry as BergamotRegistryEntry).from === "string" &&
          typeof (entry as BergamotRegistryEntry).to === "string" &&
          typeof (entry as BergamotRegistryEntry).files === "object",
      )
      .filter((entry) => isPopupEnumeratedModelPair(entry.from, entry.to));
  }

  if (!payload || typeof payload !== "object") {
    return [];
  }

  return Object.entries(payload as Record<string, BergamotRegistryEntry["files"]>)
    .map(([key, files]) => ({
      from: key.slice(0, 2),
      to: key.slice(2, 4),
      files,
    }))
    .filter((entry) => isPopupEnumeratedModelPair(entry.from, entry.to));
}

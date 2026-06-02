export const MAX_WEBLLM_TRANSLATION_MODEL_VRAM_MB = 4096;

const TRANSLATION_MODEL_PATTERNS = [
  /^Qwen3-\d+(?:\.\d+)?B-/i,
  /^Qwen2(?:\.5)?-\d+(?:\.\d+)?B-Instruct-/i,
  /^DeepSeek-R1-Distill-Qwen-\d+B-/i,
];

const NON_TRANSLATION_MODEL_PATTERNS = [
  /(?:^|-)embed(?:-|$)/i,
  /(?:^|-)Base(?:-|$)/i,
  /(?:^|-)Coder(?:-|$)/i,
  /(?:^|-)Math(?:-|$)/i,
];

export function isWebLlmTranslationModelId(modelId: string): boolean {
  const normalizedModelId = modelId.trim();
  if (!normalizedModelId) {
    return false;
  }

  if (NON_TRANSLATION_MODEL_PATTERNS.some((pattern) => pattern.test(normalizedModelId))) {
    return false;
  }

  return TRANSLATION_MODEL_PATTERNS.some((pattern) => pattern.test(normalizedModelId));
}

export function isWebLlmTranslationModelSizeAllowed(option: { vram: number }): boolean {
  return (
    option.vram <= 0 ||
    (Number.isFinite(option.vram) && option.vram <= MAX_WEBLLM_TRANSLATION_MODEL_VRAM_MB)
  );
}

import type {
  ExecutionCapability,
  ExecutionProviderKind,
} from "~/lib/support/execution-providers/types";
import type { TranslationProviderMeta } from "~/lib/domains/translation-runtime/index.js";
import type { TranslationProviderConfigField } from "./provider-config-schema";
import {
  DEFAULT_LM_STUDIO_BASE_URL,
  DEFAULT_OLLAMA_BASE_URL,
  DEFAULT_WEBLLM_MODEL,
  DEFAULT_WEBLLM_TRANSLATION_PROMPT,
  EXECUTION_PROVIDER_GROUPS,
  GEMINI_NANO_WEBLLM_MODEL,
  getExecutionProviderDefinition,
  getExecutionProviderPresentation,
  inferExecutionProviderDefinition,
  listBuiltinExecutionProviderDefinitions,
  type ExecutionProviderDefinition,
  type ExecutionProviderDefinitionDefaultConfig,
  type ExecutionProviderGroupId,
  type ExecutionProviderPresentation,
} from "~/lib/support/execution-providers/definitions";

export {
  DEFAULT_LM_STUDIO_BASE_URL,
  DEFAULT_OLLAMA_BASE_URL,
  DEFAULT_WEBLLM_MODEL,
  DEFAULT_WEBLLM_TRANSLATION_PROMPT,
  GEMINI_NANO_WEBLLM_MODEL,
};

export type TranslationProviderGroupId = ExecutionProviderGroupId;
export type TranslationProviderPresentation = ExecutionProviderPresentation;
export type TranslationProviderDefinitionDefaultConfig = ExecutionProviderDefinitionDefaultConfig;

export type TranslationProviderDefinition = Omit<
  ExecutionProviderDefinition,
  "meta" | "executionCapabilities"
>;

export const TRANSLATION_PROVIDER_GROUPS = EXECUTION_PROVIDER_GROUPS;

function toTranslationProviderDefinition(
  definition: ExecutionProviderDefinition,
): TranslationProviderDefinition {
  const { meta: _meta, executionCapabilities: _executionCapabilities, ...projected } = definition;
  return projected;
}

export function getTranslationProviderDefinition(
  providerId: string,
): TranslationProviderDefinition | undefined {
  const definition = getExecutionProviderDefinition(providerId);
  return definition ? toTranslationProviderDefinition(definition) : undefined;
}

export function listBuiltinTranslationProviderDefinitions(): TranslationProviderDefinition[] {
  return listBuiltinExecutionProviderDefinitions()
    .filter((definition) => definition.executionCapabilities.includes("translate-text"))
    .map(toTranslationProviderDefinition);
}

export function getTranslationProviderPresentation(
  definition: TranslationProviderDefinition | undefined,
): TranslationProviderPresentation | undefined {
  return getExecutionProviderPresentation(definition);
}

export function inferTranslationProviderDefinition(input: {
  id: string;
  kind: ExecutionProviderKind;
  meta?: TranslationProviderMeta;
  executionCapabilities?: readonly ExecutionCapability[];
}): TranslationProviderDefinition {
  return toTranslationProviderDefinition(inferExecutionProviderDefinition(input));
}

export function providerSupportsConfigField(
  definition: TranslationProviderDefinition | undefined,
  key: TranslationProviderConfigField["key"],
): boolean {
  return Boolean(definition?.configSchema?.some((field) => field.key === key));
}

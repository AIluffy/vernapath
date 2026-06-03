import type { AppSettingsSummary } from "./app-settings-summary";
import type { DashboardTranslator } from "./dashboard-i18n";
import type { TranslationProviderId } from "~/lib/domains/translation/providers/base";
import type { TranslationProviderConfigField } from "~/lib/domains/translation/provider-config-schema";
import { getTranslationProviderDefinition } from "~/lib/domains/translation/provider-definitions";
import type {
  BuildSettingsPageModelOptions,
  FallbackProviderConfigFieldModel,
} from "./settings-page-model-types";
import { resolveWebLlmModelOptions } from "./settings-page-webllm";

type ProviderConfigField = AppSettingsSummary["fallbackProviderConfigFields"][number];

const HIDDEN_PROVIDER_CONFIG_FIELD_KEYS = new Set(["transport"]);

function getProviderConfigFieldHint(field: ProviderConfigField, i18n: DashboardTranslator): string {
  return field.required
    ? i18n.t("settings.provider.fieldRequiredHint", { description: field.description })
    : field.description;
}

function getProviderConfigFieldPlaceholder(
  field: ProviderConfigField,
  i18n: DashboardTranslator,
): string {
  if (field.placeholder) {
    return field.placeholder;
  }

  if (field.key === "model") {
    return i18n.t("settings.provider.modelPlaceholder");
  }

  if (field.key === "prompt") {
    return i18n.t("settings.provider.prompt.placeholder");
  }

  return field.type === "url" ? "https://example.com" : "";
}

function createStringSelectOptions(
  values: string[] | undefined,
): Array<{ value: string; label: string }> | undefined {
  const normalizedValues = values?.filter((value) => value.trim().length > 0);

  return normalizedValues?.length
    ? normalizedValues.map((value) => ({
        value,
        label: value,
      }))
    : undefined;
}

function getProviderConfigFieldSelectOptions(
  field: ProviderConfigField,
  providerId: TranslationProviderId,
  summary: AppSettingsSummary,
  options: BuildSettingsPageModelOptions,
): readonly { value: string; label: string }[] | undefined {
  if (field.options?.length) {
    return field.options;
  }

  if (field.key !== "model") {
    return undefined;
  }

  if (providerId === "webllm") {
    return resolveWebLlmModelOptions(String(field.value ?? ""), options).map((option) => ({
      value: option.value,
      label: option.label,
    }));
  }

  if (providerId === "ollama") {
    return createStringSelectOptions(summary.ollama.modelOptions);
  }

  if (providerId === "lmstudio") {
    return createStringSelectOptions(summary.lmstudio.modelOptions);
  }

  return createStringSelectOptions(field.suggestions);
}

function getProviderConfigFieldControl(
  field: ProviderConfigField,
  selectOptions: readonly { value: string; label: string }[] | undefined,
): "input" | "select" | "switch" | "textarea" {
  if (field.type === "boolean") {
    return "switch";
  }

  if (field.type === "textarea") {
    return "textarea";
  }

  return selectOptions?.length ? "select" : "input";
}

function getConfiguredProviderValue(
  summary: AppSettingsSummary,
  providerId: TranslationProviderId,
  fieldKey: TranslationProviderConfigField["key"],
): string | boolean | number {
  const providerConfig = summary.settings.fallbackTranslation.providerConfigs?.[providerId];

  switch (fieldKey) {
    case "enabled":
      return providerConfig?.enabled ?? false;
    case "transport":
      return providerConfig?.transport ?? "";
    case "baseUrl":
      return providerConfig?.baseUrl ?? "";
    case "model":
      return providerConfig?.model ?? "";
    case "prompt":
      return providerConfig?.prompt ?? "";
    case "contextWindow":
      return providerConfig?.contextWindow ?? "";
    case "loadPolicy":
      return providerConfig?.loadPolicy ?? "";
    case "registryUrl":
      return providerConfig?.registryUrl ?? "";
    case "apiKeyRef":
      return providerConfig?.apiKeyRef ?? "";
    case "region":
      return providerConfig?.region ?? "";
    default:
      return "";
  }
}

function createProviderConfigFieldModel(
  field: TranslationProviderConfigField,
  providerId: TranslationProviderId,
  summary: AppSettingsSummary,
  options: BuildSettingsPageModelOptions,
  i18n: DashboardTranslator,
  selectedField?: ProviderConfigField,
): FallbackProviderConfigFieldModel {
  const value = selectedField?.value ?? getConfiguredProviderValue(summary, providerId, field.key);
  const fieldWithValue = {
    ...field,
    value,
    suggestions: selectedField?.suggestions,
  };
  const selectOptions = getProviderConfigFieldSelectOptions(
    fieldWithValue,
    providerId,
    summary,
    options,
  );

  return {
    ...fieldWithValue,
    control: getProviderConfigFieldControl(fieldWithValue, selectOptions),
    hint: getProviderConfigFieldHint(fieldWithValue, i18n),
    placeholder: getProviderConfigFieldPlaceholder(fieldWithValue, i18n),
    selectOptions,
  };
}

export function createProviderConfigFieldModels(
  providerId: TranslationProviderId,
  summary: AppSettingsSummary,
  options: BuildSettingsPageModelOptions,
  i18n: DashboardTranslator,
): FallbackProviderConfigFieldModel[] {
  const definition = getTranslationProviderDefinition(providerId);
  const configSchema =
    definition?.configSchema ??
    (summary.fallbackProviderDefinition?.id === providerId
      ? summary.fallbackProviderDefinition.configSchema
      : []);
  const selectedFieldsByKey = new Map(
    summary.fallbackProviderDefinition?.id === providerId
      ? summary.fallbackProviderConfigFields.map((field) => [field.key, field])
      : [],
  );

  return configSchema
    .filter(
      (field) =>
        !HIDDEN_PROVIDER_CONFIG_FIELD_KEYS.has(field.key) &&
        !(providerId === "webllm" && field.key === "model"),
    )
    .map((field) =>
      createProviderConfigFieldModel(
        field,
        providerId,
        summary,
        options,
        i18n,
        selectedFieldsByKey.get(field.key),
      ),
    );
}

export function createSelectedFallbackProviderConfigFieldModels(
  summary: AppSettingsSummary,
  options: BuildSettingsPageModelOptions,
  i18n: DashboardTranslator,
): FallbackProviderConfigFieldModel[] {
  const providerId = summary.settings.fallbackTranslation.selection.selectedProviderId;

  return summary.fallbackProviderConfigFields.map((field) =>
    createProviderConfigFieldModel(field, providerId, summary, options, i18n, field),
  );
}

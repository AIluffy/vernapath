import * as defaultSettingsActions from "./app-settings-actions";

export type SettingsActionDependencies = typeof defaultSettingsActions;

type SaveProviderConfigFieldAction =
  SettingsActionDependencies["saveActiveTranslationProviderConfigFieldValue"];
type SaveProviderModelAction = SettingsActionDependencies["saveProviderModel"];
type ProviderConfigProviderId = Parameters<SaveProviderConfigFieldAction>[0];
type ProviderConfigFieldValue = Parameters<SaveProviderConfigFieldAction>[2];

export type SaveTranslationApiKeyValue = (
  providerId: ProviderConfigProviderId,
  apiKeyRef: string,
) => ReturnType<SaveProviderConfigFieldAction>;

export type ClearTranslationApiKeyValue = (
  providerId: ProviderConfigProviderId,
) => ReturnType<SaveProviderConfigFieldAction>;

export type SaveProviderWorkspaceConfigFieldValue = (
  providerId: ProviderConfigProviderId,
  fieldKey: string,
  value: ProviderConfigFieldValue,
  isActiveTranslationProvider?: boolean,
) => ReturnType<SaveProviderConfigFieldAction>;

export interface SettingsActionDependencyContext {
  actions: SettingsActionDependencies;
  saveTranslationApiKeyValue: SaveTranslationApiKeyValue;
  clearTranslationApiKeyValue: ClearTranslationApiKeyValue;
  saveProviderWorkspaceConfigFieldValue: SaveProviderWorkspaceConfigFieldValue;
}

export function resolveSettingsActionDependencies(
  actionOverrides: Partial<SettingsActionDependencies> = {},
): SettingsActionDependencies {
  return {
    ...defaultSettingsActions,
    ...actionOverrides,
  } as SettingsActionDependencies;
}

export function createSettingsActionDependencyContext(
  actionOverrides: Partial<SettingsActionDependencies> = {},
): SettingsActionDependencyContext {
  const actions = resolveSettingsActionDependencies(actionOverrides);
  const saveTranslationApiKeyValue: SaveTranslationApiKeyValue = (providerId, apiKeyRef) =>
    actions.saveActiveTranslationProviderConfigFieldValue(providerId, "apiKeyRef", apiKeyRef);
  const clearTranslationApiKeyValue: ClearTranslationApiKeyValue = (providerId) =>
    actions.saveActiveTranslationProviderConfigFieldValue(providerId, "apiKeyRef", "");
  const saveProviderWorkspaceConfigFieldValue: SaveProviderWorkspaceConfigFieldValue = (
    providerId,
    fieldKey,
    value,
    isActiveTranslationProvider = false,
  ) => {
    if (fieldKey === "model" && !isActiveTranslationProvider) {
      return actions.saveProviderModel(providerId, String(value));
    }

    return actions.saveActiveTranslationProviderConfigFieldValue(providerId, fieldKey, value);
  };

  return {
    actions,
    saveTranslationApiKeyValue,
    clearTranslationApiKeyValue,
    saveProviderWorkspaceConfigFieldValue,
  };
}

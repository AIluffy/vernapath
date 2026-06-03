import * as defaultSettingsActions from "./app-settings-actions";

export type SettingsActionDependencies = typeof defaultSettingsActions;

type SaveProviderConfigFieldAction =
  SettingsActionDependencies["saveSelectedFallbackProviderConfigFieldValue"];
type SaveProviderModelAction = SettingsActionDependencies["saveProviderModel"];
type ProviderConfigProviderId = Parameters<SaveProviderConfigFieldAction>[0];
type ProviderConfigFieldValue = Parameters<SaveProviderConfigFieldAction>[2];

export type SaveFallbackApiKeyValue = (
  providerId: ProviderConfigProviderId,
  apiKeyRef: string,
) => ReturnType<SaveProviderConfigFieldAction>;

export type ClearFallbackApiKeyValue = (
  providerId: ProviderConfigProviderId,
) => ReturnType<SaveProviderConfigFieldAction>;

export type SaveProviderWorkspaceConfigFieldValue = (
  providerId: ProviderConfigProviderId,
  fieldKey: string,
  value: ProviderConfigFieldValue,
  isSelectedFallback?: boolean,
) => ReturnType<SaveProviderConfigFieldAction>;

export interface SettingsActionDependencyContext {
  actions: SettingsActionDependencies;
  saveFallbackApiKeyValue: SaveFallbackApiKeyValue;
  clearFallbackApiKeyValue: ClearFallbackApiKeyValue;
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
  const saveFallbackApiKeyValue: SaveFallbackApiKeyValue = (providerId, apiKeyRef) =>
    actions.saveSelectedFallbackProviderConfigFieldValue(providerId, "apiKeyRef", apiKeyRef);
  const clearFallbackApiKeyValue: ClearFallbackApiKeyValue = (providerId) =>
    actions.saveSelectedFallbackProviderConfigFieldValue(providerId, "apiKeyRef", "");
  const saveProviderWorkspaceConfigFieldValue: SaveProviderWorkspaceConfigFieldValue = (
    providerId,
    fieldKey,
    value,
    isSelectedFallback = false,
  ) => {
    if (fieldKey === "model" && !isSelectedFallback) {
      return actions.saveProviderModel(providerId, String(value));
    }

    return actions.saveSelectedFallbackProviderConfigFieldValue(providerId, fieldKey, value);
  };

  return {
    actions,
    saveFallbackApiKeyValue,
    clearFallbackApiKeyValue,
    saveProviderWorkspaceConfigFieldValue,
  };
}

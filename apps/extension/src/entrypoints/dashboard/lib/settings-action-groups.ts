import {
  createBasicSettingsActionGroup,
  createGeneralSettingsActionGroup,
} from "./settings-action-basic-groups";
import type { SettingsActionGroupContext } from "./settings-action-group-context";
import {
  createCacheSettingsActionGroup,
  createDiagnosticsSettingsActionGroup,
  createLanguageSettingsActionGroup,
} from "./settings-action-language-cache-groups";
import { createProviderWorkspaceSettingsActionGroup } from "./settings-action-provider-workspace-group";
import { createProvidersSettingsActionGroup } from "./settings-action-provider-group";
import {
  createFallbackSettingsActionGroup,
  createWebLlmSettingsActionGroup,
} from "./settings-action-runtime-groups";

export function createSettingsActionGroups(context: SettingsActionGroupContext) {
  return {
    basic: createBasicSettingsActionGroup(context),
    general: createGeneralSettingsActionGroup(context),
    providers: createProvidersSettingsActionGroup(context),
    providerWorkspace: createProviderWorkspaceSettingsActionGroup(context),
    webllm: createWebLlmSettingsActionGroup(context),
    language: createLanguageSettingsActionGroup(context),
    fallback: createFallbackSettingsActionGroup(context),
    cache: createCacheSettingsActionGroup(context),
    diagnostics: createDiagnosticsSettingsActionGroup(context),
  };
}

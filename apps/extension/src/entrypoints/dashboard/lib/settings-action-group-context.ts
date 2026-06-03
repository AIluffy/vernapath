import type { SettingsActionBinders } from "./settings-action-binders";
import type { SettingsActionDependencyContext } from "./settings-action-dependencies";

export interface SettingsActionGroupContext extends SettingsActionBinders {
  dependencies: SettingsActionDependencyContext;
}

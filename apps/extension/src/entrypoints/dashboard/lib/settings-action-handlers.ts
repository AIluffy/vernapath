import { createSettingsActionBinders, type RunSettingsAction } from "./settings-action-binders";
import {
  createSettingsActionDependencyContext,
  type SettingsActionDependencies,
} from "./settings-action-dependencies";
import { createSettingsActionGroups } from "./settings-action-groups";

export type { RunSettingsAction, SettingsActionResult } from "./settings-action-binders";
export type { SettingsActionDependencies } from "./settings-action-dependencies";

export function createSettingsActionHandlers(
  runAction: RunSettingsAction,
  actionOverrides: Partial<SettingsActionDependencies> = {},
) {
  const binders = createSettingsActionBinders(runAction);
  const dependencies = createSettingsActionDependencyContext(actionOverrides);

  return createSettingsActionGroups({
    ...binders,
    dependencies,
  });
}

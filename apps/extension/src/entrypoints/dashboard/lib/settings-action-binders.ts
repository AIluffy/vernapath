import type { AppSettingsSummary } from "./app-settings-summary";

export type SettingsActionResult = boolean | void;

export type RunSettingsAction = (
  label: string,
  action: () => Promise<AppSettingsSummary>,
  successMessage?: string,
) => SettingsActionResult | Promise<SettingsActionResult>;

export type ActionText<TArgs extends unknown[]> = string | ((...args: TArgs) => string);
export type SummaryAction<TArgs extends unknown[]> = (
  ...args: TArgs
) => Promise<AppSettingsSummary>;
export type SettingsActionHandler<TArgs extends unknown[]> = (
  ...args: TArgs
) => void | Promise<void>;
export type ResultSettingsActionHandler<TArgs extends unknown[]> = (
  ...args: TArgs
) => SettingsActionResult | Promise<SettingsActionResult>;

export type BindSettingsAction = <TArgs extends unknown[]>(
  label: ActionText<TArgs>,
  action: SummaryAction<TArgs>,
  successMessage?: ActionText<TArgs>,
) => SettingsActionHandler<TArgs>;

export type BindResultSettingsAction = <TArgs extends unknown[]>(
  label: ActionText<TArgs>,
  action: SummaryAction<TArgs>,
  successMessage?: ActionText<TArgs>,
) => ResultSettingsActionHandler<TArgs>;

export interface SettingsActionBinders {
  bindAction: BindSettingsAction;
  bindResultAction: BindResultSettingsAction;
}

function resolveActionText<TArgs extends unknown[]>(text: ActionText<TArgs>, args: TArgs): string {
  return typeof text === "function" ? text(...args) : text;
}

function isPromiseLike<T>(value: unknown): value is Promise<T> {
  return (
    Boolean(value) &&
    (typeof value === "object" || typeof value === "function") &&
    "then" in (value as Record<string, unknown>)
  );
}

function toVoidActionResult(
  result: SettingsActionResult | Promise<SettingsActionResult>,
): void | Promise<void> {
  if (isPromiseLike<SettingsActionResult>(result)) {
    return result.then(() => undefined);
  }
}

function createActionBinder(runAction: RunSettingsAction): BindSettingsAction {
  return function bindAction<TArgs extends unknown[]>(
    label: ActionText<TArgs>,
    action: SummaryAction<TArgs>,
    successMessage?: ActionText<TArgs>,
  ): SettingsActionHandler<TArgs> {
    return (...args) => {
      const result = runAction(
        resolveActionText(label, args),
        () => action(...args),
        successMessage ? resolveActionText(successMessage, args) : undefined,
      );
      return toVoidActionResult(result);
    };
  };
}

function createResultActionBinder(runAction: RunSettingsAction): BindResultSettingsAction {
  return function bindResultAction<TArgs extends unknown[]>(
    label: ActionText<TArgs>,
    action: SummaryAction<TArgs>,
    successMessage?: ActionText<TArgs>,
  ): ResultSettingsActionHandler<TArgs> {
    return (...args) => {
      return runAction(
        resolveActionText(label, args),
        () => action(...args),
        successMessage ? resolveActionText(successMessage, args) : undefined,
      );
    };
  };
}

export function createSettingsActionBinders(runAction: RunSettingsAction): SettingsActionBinders {
  return {
    bindAction: createActionBinder(runAction),
    bindResultAction: createResultActionBinder(runAction),
  };
}

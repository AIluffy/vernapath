import type { SettingsState } from "~/lib/domains/settings/store";
import { getExtensionState, updateExtensionState } from "~/lib/platform/storage/state";

export type RuntimeMode = "lite" | "standard" | "enhanced" | "safe";
export type RuntimeFailureKind = "provider" | "switcher" | "offscreen" | "permissions";

export interface RuntimeModeState {
  currentMode: RuntimeMode;
  manualModeOverride?: RuntimeMode;
  providerFailureStreak: number;
  switcherFailureStreak: number;
  offscreenFailureStreak: number;
  permissionsFailureStreak: number;
  lastModeReason?: string;
  updatedAt: string;
}

const DEFAULT_MODE_STATE: RuntimeModeState = {
  currentMode: "standard",
  providerFailureStreak: 0,
  switcherFailureStreak: 0,
  offscreenFailureStreak: 0,
  permissionsFailureStreak: 0,
  updatedAt: new Date(0).toISOString(),
};

function getFailureStreakKey(
  kind: RuntimeFailureKind,
): keyof Pick<
  RuntimeModeState,
  | "providerFailureStreak"
  | "switcherFailureStreak"
  | "offscreenFailureStreak"
  | "permissionsFailureStreak"
> {
  return `${kind}FailureStreak`;
}

export async function getRuntimeModeState(): Promise<RuntimeModeState> {
  const state = await getExtensionState();
  return {
    ...DEFAULT_MODE_STATE,
    ...state.runtimeModeState,
  };
}

export async function resolveRuntimeMode(
  settings: Pick<SettingsState, "startupMode">,
): Promise<RuntimeModeState> {
  const state = await getRuntimeModeState();
  if (state.manualModeOverride) {
    return state;
  }

  const derivedMode: RuntimeMode =
    settings.startupMode === "lite"
      ? "lite"
      : settings.startupMode === "enhanced"
        ? "enhanced"
        : "standard";

  if (state.currentMode === derivedMode) {
    return state;
  }

  const nextState = {
    ...state,
    currentMode: derivedMode,
    lastModeReason: "Derived from startup settings.",
    updatedAt: new Date().toISOString(),
  };

  await updateExtensionState({
    runtimeModeState: nextState,
  });
  return nextState;
}

export async function setRuntimeMode(
  currentMode: RuntimeMode,
  reason: string,
  manual = true,
): Promise<RuntimeModeState> {
  const state = await getRuntimeModeState();
  const nextState: RuntimeModeState = {
    ...state,
    currentMode,
    manualModeOverride: manual ? currentMode : undefined,
    lastModeReason: reason,
    updatedAt: new Date().toISOString(),
  };

  await updateExtensionState({
    runtimeModeState: nextState,
  });
  return nextState;
}

export async function clearRuntimeModeOverride(): Promise<RuntimeModeState> {
  const state = await getRuntimeModeState();
  const nextState: RuntimeModeState = {
    ...state,
    manualModeOverride: undefined,
    updatedAt: new Date().toISOString(),
  };

  await updateExtensionState({
    runtimeModeState: nextState,
  });
  return nextState;
}

export async function recordRuntimeFailure(
  kind: RuntimeFailureKind,
  reason: string,
): Promise<RuntimeModeState> {
  const state = await getRuntimeModeState();
  const streakKey = getFailureStreakKey(kind);
  const nextStreak = (state[streakKey] ?? 0) + 1;

  const nextMode =
    kind === "permissions" || kind === "offscreen" || nextStreak >= 3
      ? "safe"
      : nextStreak >= 2
        ? "lite"
        : state.currentMode;

  const nextState: RuntimeModeState = {
    ...state,
    [streakKey]: nextStreak,
    currentMode: nextMode,
    lastModeReason: reason,
    updatedAt: new Date().toISOString(),
  };

  await updateExtensionState({
    runtimeModeState: nextState,
  });
  return nextState;
}

export async function recordRuntimeSuccess(kind: RuntimeFailureKind): Promise<RuntimeModeState> {
  const state = await getRuntimeModeState();
  const streakKey = getFailureStreakKey(kind);
  const nextState: RuntimeModeState = {
    ...state,
    [streakKey]: 0,
    updatedAt: new Date().toISOString(),
  };

  await updateExtensionState({
    runtimeModeState: nextState,
  });
  return nextState;
}

export async function resetRuntimeModeState(): Promise<RuntimeModeState> {
  await updateExtensionState({
    runtimeModeState: DEFAULT_MODE_STATE,
  });
  return DEFAULT_MODE_STATE;
}

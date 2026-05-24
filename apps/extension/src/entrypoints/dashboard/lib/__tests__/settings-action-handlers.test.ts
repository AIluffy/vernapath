import { describe, expect, it, vi } from "vite-plus/test";

vi.mock("../app-settings-actions", () => ({}));

import {
  createSettingsActionHandlers,
  type RunSettingsAction,
  type SettingsActionDependencies,
} from "../settings-action-handlers";
import type { AppSettingsSummary } from "../app-settings-summary";

describe("createSettingsActionHandlers", () => {
  it("returns the runAction promise and exposes a save action that resolves the updated summary", async () => {
    type CustomProviderConfig = Parameters<
      SettingsActionDependencies["saveAiCustomProviderValue"]
    >[0];

    const input: CustomProviderConfig = {
      providerId: "custom",
      label: "Custom",
      baseUrl: "https://api.example.test/v1",
    };
    const savedSummary = {
      settings: {
        savedCustomProvider: input,
      },
    } as unknown as AppSettingsSummary;
    const runActionPromise = Promise.resolve();
    let capturedAction:
      | {
          label: string;
          action: () => Promise<AppSettingsSummary>;
          successMessage?: string;
        }
      | undefined;
    const runAction: RunSettingsAction = (label, action, successMessage) => {
      capturedAction = { label, action, successMessage };
      return runActionPromise;
    };
    const handlers = createSettingsActionHandlers(runAction, {
      saveAiCustomProviderValue: async (config) =>
        ({
          settings: {
            savedCustomProvider: config,
          },
        }) as unknown as AppSettingsSummary,
    });

    const result = handlers.providers.onAiCustomProviderChange(input);

    expect(result).toBe(runActionPromise);
    await expect(result).resolves.toBeUndefined();
    expect(capturedAction?.label).toBe("Custom provider custom");
    expect(capturedAction?.successMessage).toBe("custom saved.");
    await expect(capturedAction?.action()).resolves.toEqual(savedSummary);
  });

  it("exposes startup behavior from Cache & Runtime actions", async () => {
    const savedSummary = {
      settings: {
        startupMode: "lite",
      },
    } as unknown as AppSettingsSummary;
    let capturedAction:
      | {
          label: string;
          action: () => Promise<AppSettingsSummary>;
          successMessage?: string;
        }
      | undefined;
    const runAction: RunSettingsAction = (label, action, successMessage) => {
      capturedAction = { label, action, successMessage };
    };
    const saveAppStartBehavior = vi.fn(async () => savedSummary);
    const handlers = createSettingsActionHandlers(runAction, {
      saveAppStartBehavior,
    });

    handlers.cache.onStartupModeChange("lite");

    expect(capturedAction?.label).toBe("Startup behavior");
    expect(capturedAction?.successMessage).toBe("Startup behavior updated.");
    await expect(capturedAction?.action()).resolves.toEqual(savedSummary);
    expect(saveAppStartBehavior).toHaveBeenCalledWith("lite");
  });
});

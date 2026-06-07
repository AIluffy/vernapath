import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vite-plus/test";

const appPath = fileURLToPath(new URL("../../App.svelte", import.meta.url));
const dashboardPagePath = fileURLToPath(new URL("../DashboardPage.svelte", import.meta.url));
const dashboardControllerPath = fileURLToPath(
  new URL("../../lib/dashboard-page-controller.svelte.ts", import.meta.url),
);
const settingsPagePath = fileURLToPath(new URL("../SettingsPage.svelte", import.meta.url));
const settingsControllerPath = fileURLToPath(
  new URL("../../lib/settings-page-controller.svelte.ts", import.meta.url),
);
const toastViewportPath = fileURLToPath(
  new URL("../../components/ToastViewport.svelte", import.meta.url),
);

const appSource = readFileSync(appPath, "utf8");
const dashboardPageSource = readFileSync(dashboardPagePath, "utf8");
const dashboardControllerSource = readFileSync(dashboardControllerPath, "utf8");
const settingsPageSource = readFileSync(settingsPagePath, "utf8");
const settingsControllerSource = readFileSync(settingsControllerPath, "utf8");
const toastViewportSource = readFileSync(toastViewportPath, "utf8");

describe("toast feedback", () => {
  it("keeps the dashboard root responsible for toast queueing and expiry", () => {
    expect(appSource).toContain("let toastMessages = $state<ToastMessage[]>([]);");
    expect(appSource).toContain("function showToast(message: ToastMessageInput)");
    expect(appSource).toContain("slice(-MAX_VISIBLE_TOASTS)");
    expect(appSource).toContain("message.durationMs ?? DEFAULT_TOAST_DURATION_MS");
    expect(appSource).toContain("<ToastViewport");
    expect(appSource).toContain("onToast={showToast}");
  });

  it("renders toast messages with manual dismissal support", () => {
    expect(toastViewportSource).toContain("messages: ToastMessage[];");
    expect(toastViewportSource).toContain("{#each messages as message (message.id)}");
    expect(toastViewportSource).toContain('class="toast-message"');
    expect(toastViewportSource).toContain("onclick={() => onDismiss(message.id)}");
  });

  it("sends dashboard success feedback to toast while retaining persistent errors", () => {
    expect(dashboardPageSource).toContain("onToast?: (message: ToastMessageInput) => void;");
    expect(dashboardControllerSource).toContain("function createSuccessToast(");
    expect(dashboardControllerSource).toContain("getInput().onToast?.(");
    expect(dashboardControllerSource).not.toContain("updateNotice = createSuccessNotice");
    expect(dashboardControllerSource).toContain("updateNotice = createErrorNotice");
    expect(dashboardPageSource).toContain("<ErrorBanner");
  });

  it("sends settings success messages to toast without using the error notice region", () => {
    expect(settingsPageSource).toContain("onToast?: (message: ToastMessageInput) => void;");
    expect(settingsControllerSource).toContain("successMessage?: string");
    expect(settingsControllerSource).toContain("if (successMessage)");
    expect(settingsControllerSource).toContain("getInput().onToast?.({");
    expect(settingsControllerSource).toContain("await runAction(label, action, successMessage)");
    expect(settingsControllerSource).not.toContain("errorNotice = successMessage");
    expect(settingsControllerSource).toContain("errorNotice = withErrorActions");
  });
});

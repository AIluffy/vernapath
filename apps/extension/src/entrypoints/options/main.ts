import { getDashboardPageUrl } from "~/lib/platform/browser/dashboard-page";

const app = document.getElementById("app");

if (app) {
  app.textContent = "Redirecting to dashboard settings...";
}

window.location.replace(getDashboardPageUrl("settings"));

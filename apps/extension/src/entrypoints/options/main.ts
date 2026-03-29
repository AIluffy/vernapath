import { getDashboardPageUrl } from "~/lib/browser/dashboard-page";

const app = document.getElementById("app");

if (app) {
  app.textContent = "Redirecting to dashboard settings...";
}

window.location.replace(getDashboardPageUrl("settings"));

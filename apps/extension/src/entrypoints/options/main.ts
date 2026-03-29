import { getExtensionAppUrl } from "~/lib/browser/extension-app";

const app = document.getElementById("app");

if (app) {
  app.textContent = "Redirecting to settings...";
}

window.location.replace(getExtensionAppUrl("settings"));

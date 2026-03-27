import "~/modules/ui/app.css";
import appConfig from "~/app.config";
import { registerOffscreenHandlers } from "~/modules/messaging/offscreen-handlers";

registerOffscreenHandlers();

const app = document.getElementById("app");

if (app) {
  app.innerHTML = `
    <main class="app-shell">
      <section class="card-surface max-w-xl">
        <p class="eyebrow">Offscreen</p>
        <h1 class="panel-title">${appConfig.pageTitles.offscreen}</h1>
        <p class="panel-copy">
          This hidden document now hosts heavy provider lifecycle and batch translation tasks away from popup and content script surfaces.
        </p>
      </section>
    </main>
  `;
}

import { registerContentHandlers } from "~/lib/platform/messaging/content-handlers";
import { createLogger } from "~/lib/support/shared/logger";

const logger = createLogger("page-language.content");

export default defineContentScript({
  matches: ["<all_urls>"],
  runAt: "document_idle",
  main() {
    registerContentHandlers();
    logger.info("Page language content handlers registered", { href: window.location.href });
  },
});

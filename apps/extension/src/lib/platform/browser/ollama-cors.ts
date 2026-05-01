import { createLogger } from "~/lib/support/shared/logger";

const logger = createLogger("ollama-cors");

const REMOVE_OLLAMA_ORIGIN_RULE_ID = 10_001;
const OLLAMA_URL_FILTER =
  "^https?://((localhost|127\\.0\\.0\\.1|\\[::1\\])(:[0-9]+)?|[^/]*:11434)/(api|v1)(/.*)?$";

function canUseDeclarativeNetRequest(): boolean {
  return Boolean(browser.declarativeNetRequest?.updateDynamicRules);
}

export async function registerOllamaCorsBypassRule(): Promise<void> {
  if (!canUseDeclarativeNetRequest()) {
    logger.debug("declarativeNetRequest is not available for Ollama CORS bypass");
    return;
  }

  try {
    await browser.declarativeNetRequest.updateDynamicRules({
      removeRuleIds: [REMOVE_OLLAMA_ORIGIN_RULE_ID],
      addRules: [
        {
          id: REMOVE_OLLAMA_ORIGIN_RULE_ID,
          priority: 1,
          action: {
            type: "modifyHeaders",
            requestHeaders: [
              {
                header: "Origin",
                operation: "remove",
              },
            ],
          },
          condition: {
            regexFilter: OLLAMA_URL_FILTER,
            initiatorDomains: [browser.runtime.id],
            resourceTypes: ["xmlhttprequest"],
          },
        },
      ],
    });

    logger.info("Ollama CORS bypass rule registered", {
      ruleId: REMOVE_OLLAMA_ORIGIN_RULE_ID,
      urlFilter: OLLAMA_URL_FILTER,
    });
  } catch (error: unknown) {
    logger.error("Failed to register Ollama CORS bypass rule", { error });
  }
}

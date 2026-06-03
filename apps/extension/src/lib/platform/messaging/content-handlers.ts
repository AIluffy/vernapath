import { createLogger } from "~/lib/support/shared/logger";
import { getRuntimePolicySettings } from "~/lib/support/runtime-policy";
import type { PageTranslationDomSession } from "~/lib/domains/translation/dom/engine";
import type {
  ExtensionMessage,
  ExtensionResponse,
  LanguageStatusMessage,
} from "~/lib/platform/messaging/protocol";
import { resolveLanguagePreference } from "~/lib/domains/language/language-preferences";

const logger = createLogger("content-handlers");
const statusListeners = new Set<(payload: LanguageStatusMessage["payload"]) => void>();
let handlersRegistered = false;
let activeTranslationSession: PageTranslationDomSession | null = null;

type LanguageOrchestratorModule = typeof import("~/lib/domains/language/orchestrator");
type LanguageResolverModule = typeof import("~/lib/domains/language/resolver");
type RecipeCacheModule = typeof import("~/lib/domains/language/recipe-cache");
type TranslationPipelineModule = typeof import("~/lib/domains/translation/pipeline");

interface ContentHandlerModules {
  languageOrchestrator: LanguageOrchestratorModule;
  languageResolver: LanguageResolverModule;
}

let contentHandlerModulesPromise: Promise<ContentHandlerModules> | undefined;
let recipeCacheModulePromise: Promise<RecipeCacheModule> | undefined;
let translationPipelineModulePromise: Promise<TranslationPipelineModule> | undefined;

function loadContentHandlerModules(): Promise<ContentHandlerModules> {
  contentHandlerModulesPromise ??= Promise.all([
    import("~/lib/domains/language/orchestrator"),
    import("~/lib/domains/language/resolver"),
  ])
    .then(([languageOrchestrator, languageResolver]) => ({
      languageOrchestrator,
      languageResolver,
    }))
    .catch((error: unknown) => {
      contentHandlerModulesPromise = undefined;
      throw error;
    });

  return contentHandlerModulesPromise;
}

function loadRecipeCacheModule(): Promise<RecipeCacheModule> {
  recipeCacheModulePromise ??= import("~/lib/domains/language/recipe-cache").catch(
    (error: unknown) => {
      recipeCacheModulePromise = undefined;
      throw error;
    },
  );

  return recipeCacheModulePromise;
}

function loadTranslationPipelineModule(): Promise<TranslationPipelineModule> {
  translationPipelineModulePromise ??= import("~/lib/domains/translation/pipeline").catch(
    (error: unknown) => {
      translationPipelineModulePromise = undefined;
      throw error;
    },
  );

  return translationPipelineModulePromise;
}

export function subscribeLanguageStatus(
  listener: (payload: LanguageStatusMessage["payload"]) => void,
): () => void {
  statusListeners.add(listener);
  return () => statusListeners.delete(listener);
}

function emitStatus(payload: LanguageStatusMessage["payload"]): void {
  for (const listener of statusListeners) {
    listener(payload);
  }
}

async function restoreActiveTranslationSession(): Promise<boolean> {
  if (!activeTranslationSession) {
    return false;
  }

  const session = activeTranslationSession;
  activeTranslationSession = null;
  await session.restore();
  return true;
}

export function registerContentHandlers(): void {
  if (handlersRegistered) {
    return;
  }

  browser.runtime.onMessage.addListener(
    (message: ExtensionMessage, _sender, sendResponse: (response: ExtensionResponse) => void) => {
      if (message.type === "language.resolve.local") {
        void getRuntimePolicySettings()
          .then(async (settings) => {
            const { languageOrchestrator, languageResolver } = await loadContentHandlerModules();
            const { DEFAULT_FALLBACK_LANGUAGE_CODES, resolveLanguageEntries } =
              languageOrchestrator;
            const { resolveSiteLanguageCapability } = languageResolver;

            const capability = await resolveSiteLanguageCapability(document, window.location.href, {
              tabId: message.payload?.tabId,
              useRecipeCache: message.payload?.useRecipeCache ?? settings.recipeCacheEnabled,
              settings,
              forceFresh: message.payload?.forceFresh,
              suppressPersistence: message.payload?.suppressPersistence,
            });
            return {
              capability,
              entries: resolveLanguageEntries(capability, [...DEFAULT_FALLBACK_LANGUAGE_CODES]),
            };
          })
          .then(({ capability, entries }) => {
            sendResponse({
              ok: true,
              type: "language.resolve.local",
              data: {
                capability,
                entries,
              },
            });
          })
          .catch((error: unknown) => {
            sendResponse({
              ok: false,
              type: message.type,
              error: error instanceof Error ? error.message : "Local capability resolve failed",
            });
          });
        return true;
      }

      if (message.type === "language.switch.local") {
        void getRuntimePolicySettings()
          .then(async (settings) => {
            const { languageOrchestrator } = await loadContentHandlerModules();
            const nativeResult = await languageOrchestrator.switchPageLanguage(
              message.payload.targetLanguage,
              document,
              window.location.href,
              settings.recipeCacheEnabled,
              settings,
            );
            return {
              nativeResult,
              entries: languageOrchestrator.resolveLanguageEntries(nativeResult.capability, [
                ...languageOrchestrator.DEFAULT_FALLBACK_LANGUAGE_CODES,
              ]),
            };
          })
          .then(({ nativeResult, entries }) => {
            sendResponse({
              ok: true,
              type: "language.switch.local",
              data: {
                status:
                  nativeResult.status === "success" || nativeResult.status === "partial"
                    ? "success"
                    : "failed",
                targetLanguage: nativeResult.targetLanguage,
                capability: nativeResult.capability,
                entries,
                nativeResult,
              },
            });
          })
          .catch((error: unknown) => {
            sendResponse({
              ok: false,
              type: message.type,
              error: error instanceof Error ? error.message : "Local switch failed",
            });
          });
        return true;
      }

      if (message.type === "translation.fallback.local") {
        void (async () => {
          try {
            logger.info("Translation fallback started in content script", {
              targetLanguage: message.payload.targetLanguage,
              sourceLanguage: message.payload.sourceLanguage,
            });
            if (!message.payload.skipRestore) {
              await restoreActiveTranslationSession();
            }
            const settings = await getRuntimePolicySettings();
            const [{ languageOrchestrator, languageResolver }, { runTranslationPipeline }] =
              await Promise.all([loadContentHandlerModules(), loadTranslationPipelineModule()]);
            const { DEFAULT_FALLBACK_LANGUAGE_CODES, resolveLanguageEntries } =
              languageOrchestrator;
            const { resolveSiteLanguageCapability } = languageResolver;
            const capability =
              message.payload.resolvedCapability ??
              (await resolveSiteLanguageCapability(document, window.location.href, {
                useRecipeCache: settings.recipeCacheEnabled,
                settings,
              }));
            const sourceLanguage =
              message.payload.sourceLanguage ??
              resolveLanguagePreference({
                capability,
                settings,
                targetLanguage: message.payload.targetLanguage,
              }).sourceLanguage;
            let pendingSession: PageTranslationDomSession | null = null;
            const translationResult = await runTranslationPipeline(
              {
                targetLanguage: message.payload.targetLanguage,
                sourceLanguage,
              },
              document,
              {
                persistent: true,
                lazy: true,
                onSession(session) {
                  pendingSession = session;
                },
                onProgress(progress) {
                  emitStatus({
                    status: "fallback",
                    targetLanguage: message.payload.targetLanguage,
                    detail: "Translating page content.",
                    translationProgress: progress,
                  });
                },
              },
            );
            const nextSession = pendingSession as PageTranslationDomSession | null;
            if (translationResult.status === "success" && nextSession !== null) {
              activeTranslationSession = nextSession;
            } else if (nextSession !== null) {
              await nextSession.restore();
            }
            logger.info("Translation fallback completed", {
              status: translationResult.status,
              provider: translationResult.provider,
              translatedNodes: translationResult.translatedNodes,
            });
            sendResponse({
              ok: true,
              type: "translation.fallback.local",
              data: {
                status: translationResult.status === "success" ? "fallback" : "failed",
                targetLanguage: message.payload.targetLanguage,
                capability,
                entries: resolveLanguageEntries(capability, [...DEFAULT_FALLBACK_LANGUAGE_CODES]),
                translationResult,
              },
            });
          } catch (error: unknown) {
            sendResponse({
              ok: false,
              type: message.type,
              error: error instanceof Error ? error.message : "Local translation failed",
            });
          }
        })();
        return true;
      }

      if (message.type === "translation.restore.local") {
        void restoreActiveTranslationSession()
          .then((restored) => {
            sendResponse({
              ok: true,
              type: "translation.restore.local",
              data: { restored },
            });
          })
          .catch((error: unknown) => {
            sendResponse({
              ok: false,
              type: message.type,
              error: error instanceof Error ? error.message : "Local translation restore failed",
            });
          });
        return true;
      }

      if (message.type === "recipe.promote.local") {
        void getRuntimePolicySettings()
          .then(async (settings) => {
            const [{ languageOrchestrator, languageResolver }, { promoteRecipeToVerified }] =
              await Promise.all([loadContentHandlerModules(), loadRecipeCacheModule()]);
            const { DEFAULT_FALLBACK_LANGUAGE_CODES, resolveLanguageEntries } =
              languageOrchestrator;
            const { resolveSiteLanguageCapability, collectDetectionProbes } = languageResolver;
            const capability = await resolveSiteLanguageCapability(document, window.location.href, {
              useRecipeCache: settings.recipeCacheEnabled,
              settings,
              forceFresh: true,
            });
            const probes = collectDetectionProbes(window.location.href, document);
            await promoteRecipeToVerified(window.location.href, capability, probes, {
              enabled: settings.recipeCacheEnabled,
              ttlHours: settings.recipeCacheTtlHours,
            });

            sendResponse({
              ok: true,
              type: "recipe.promote.local",
              data: {
                capability: {
                  ...capability,
                  recipeMatched: true,
                  lastRecipeVerification: "success",
                },
                entries: resolveLanguageEntries(capability, [...DEFAULT_FALLBACK_LANGUAGE_CODES]),
              },
            });
          })
          .catch((error: unknown) => {
            sendResponse({
              ok: false,
              type: message.type,
              error: error instanceof Error ? error.message : "Recipe promotion failed",
            });
          });
        return true;
      }

      if (message.type === "language.status") {
        emitStatus(message.payload);
        sendResponse({
          ok: true,
          type: "language.status",
          data: message.payload,
        });
        return false;
      }

      return false;
    },
  );

  handlersRegistered = true;
  void loadContentHandlerModules().catch((error: unknown) => {
    logger.warn("Failed to preload core content handler modules", { error });
  });
  logger.debug("Content handlers ready");
}

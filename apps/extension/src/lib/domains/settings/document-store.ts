import { getStoredSettings, setStoredSettings } from "~/lib/platform/storage/settings";

export type SettingsDocument = Record<string, unknown>;

interface SettingsDocumentUpdate<TResult> {
  settings: SettingsDocument;
  result: TResult;
}

let documentUpdateQueue: Promise<void> = Promise.resolve();

export async function getSettingsDocument(): Promise<SettingsDocument> {
  return (await getStoredSettings<SettingsDocument>()) ?? {};
}

export async function setSettingsDocument(settings: SettingsDocument): Promise<void> {
  await setStoredSettings(settings);
}

export async function updateSettingsDocument<TResult>(
  updater: (
    currentDocument: SettingsDocument,
  ) => SettingsDocumentUpdate<TResult> | Promise<SettingsDocumentUpdate<TResult>>,
): Promise<TResult> {
  const operation = documentUpdateQueue.then(async () => {
    const currentDocument = { ...(await getSettingsDocument()) };
    const next = await updater(currentDocument);
    await setStoredSettings(next.settings);
    return next.result;
  });

  documentUpdateQueue = operation.then(
    () => undefined,
    () => undefined,
  );

  return operation;
}

export async function replaceSettingsDocument(settings: SettingsDocument): Promise<void> {
  await updateSettingsDocument(() => ({
    settings,
    result: undefined,
  }));
}

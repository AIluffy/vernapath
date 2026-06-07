import type { TranslationProviderId } from "~/lib/domains/translation/providers/registry";
import type { createSettingsActionHandlers } from "./settings-action-handlers";
import type {
  OllamaConnectionModelItem,
  ProviderWorkspaceConfigItemModel,
  TranslationProviderCardModel,
  WebLlmConnectionModelItem,
} from "./settings-page-model";
import {
  getWasmNmtAutoLoadKey,
  shouldAutoLoadWasmNmtProvider,
} from "./provider-workspace-auto-load";

export type ProviderWorkspaceActions = ReturnType<
  typeof createSettingsActionHandlers
>["providerWorkspace"];

interface ProviderDetailRuntimeControllerInput {
  item: ProviderWorkspaceConfigItemModel | null;
  actions: ProviderWorkspaceActions;
  busy?: boolean;
}

function toTranslationProviderId(providerId: string): TranslationProviderId {
  return providerId as TranslationProviderId;
}

function didActionSucceed(result: unknown): boolean {
  return result !== false;
}

export function createProviderDetailRuntimeController(
  getInput: () => ProviderDetailRuntimeControllerInput,
) {
  let lastWasmNmtAutoLoadKey = "";
  let webLlmSelectionSubmitting = $state(false);
  let webLlmModelActionSubmitting = $state(false);
  let webLlmCancelSubmitting = $state(false);
  let webLlmRefreshSubmitting = $state(false);

  const localServerConnection = $derived.by(
    () => getInput().item?.ollamaConnection ?? getInput().item?.lmstudioConnection ?? null,
  );
  const webllmConnection = $derived.by(() => getInput().item?.webllmConnection ?? null);
  const genericAiProviderConnection = $derived.by(() =>
    localServerConnection ? null : getInput().item?.aiProvider,
  );

  function updateFallbackField(
    nextItem: ProviderWorkspaceConfigItemModel,
    fieldKey: string,
    nextValue: string | boolean | number,
  ) {
    return getInput().actions.onProviderConfigFieldChange(
      toTranslationProviderId(nextItem.providerId),
      fieldKey,
      nextValue,
      Boolean(nextItem.translationProvider?.isActive),
    );
  }

  function selectLocalServerModel(
    nextItem: ProviderWorkspaceConfigItemModel,
    model: OllamaConnectionModelItem,
  ) {
    if (!model.selectable || model.selected) {
      return;
    }

    return updateFallbackField(nextItem, "model", model.name);
  }

  function getSelectedWebLlmModel(): string {
    return webllmConnection?.selectedModel ?? "";
  }

  function isSelectedWebLlmModel(model: WebLlmConnectionModelItem): boolean {
    return model.value === getSelectedWebLlmModel();
  }

  async function selectWebLlmModel(model: WebLlmConnectionModelItem): Promise<boolean> {
    const item = getInput().item;
    if (!item || !model.selectable) {
      return false;
    }

    if (isSelectedWebLlmModel(model)) {
      return true;
    }

    const result = await updateFallbackField(item, "model", model.value);
    return didActionSucceed(result);
  }

  async function handleRuntimeAction(provider: TranslationProviderCardModel) {
    const actions = getInput().actions;
    if (provider.webllmModelLoad?.action === "retry") {
      await actions.onRetryWebLlm();
    } else if (provider.webllmModelLoad?.action === "initialize") {
      await actions.onInitializeWebLlm();
    }

    if (provider.wasmNmtModelLoad?.action === "retry") {
      await actions.onRetryWasm();
    } else if (provider.wasmNmtModelLoad?.action === "initialize") {
      await actions.onInitializeWasm();
    }
  }

  async function handleWebLlmModelSelect(model: WebLlmConnectionModelItem) {
    if (webLlmSelectionSubmitting || webLlmModelActionSubmitting) {
      return;
    }

    webLlmSelectionSubmitting = true;
    try {
      await selectWebLlmModel(model);
    } finally {
      webLlmSelectionSubmitting = false;
    }
  }

  async function handleWebLlmModelAction(
    model: WebLlmConnectionModelItem,
    event?: Pick<MouseEvent, "stopPropagation">,
  ) {
    event?.stopPropagation();
    if (webLlmModelActionSubmitting || webLlmSelectionSubmitting || !model.action) {
      return;
    }

    webLlmModelActionSubmitting = true;
    try {
      const selected = await selectWebLlmModel(model);
      if (!selected) {
        return;
      }

      if (model.action === "retry") {
        await getInput().actions.onRetryWebLlm();
      } else {
        await getInput().actions.onInitializeWebLlm();
      }
    } finally {
      webLlmModelActionSubmitting = false;
    }
  }

  async function cancelWebLlmLoad() {
    if (webLlmCancelSubmitting) {
      return;
    }

    webLlmCancelSubmitting = true;
    try {
      await getInput().actions.onCancelWebLlm();
    } finally {
      webLlmCancelSubmitting = false;
    }
  }

  async function handleWebLlmStatusRefresh() {
    if (webLlmRefreshSubmitting) {
      return;
    }

    webLlmRefreshSubmitting = true;
    try {
      await getInput().actions.onConnectWebLlmRuntime();
    } finally {
      webLlmRefreshSubmitting = false;
    }
  }

  $effect(() => {
    const { item, actions, busy = false } = getInput();
    const shouldAutoLoadWasmNmt = shouldAutoLoadWasmNmtProvider(item, busy);
    const wasmNmtAutoLoadKey = getWasmNmtAutoLoadKey(item, busy);

    if (
      !shouldAutoLoadWasmNmt ||
      !wasmNmtAutoLoadKey ||
      wasmNmtAutoLoadKey === lastWasmNmtAutoLoadKey
    ) {
      return;
    }

    lastWasmNmtAutoLoadKey = wasmNmtAutoLoadKey;
    void actions.onInitializeWasm();
  });

  return {
    get localServerConnection() {
      return localServerConnection;
    },
    get webllmConnection() {
      return webllmConnection;
    },
    get genericAiProviderConnection() {
      return genericAiProviderConnection;
    },
    get webLlmSelectionSubmitting() {
      return webLlmSelectionSubmitting;
    },
    get webLlmModelActionSubmitting() {
      return webLlmModelActionSubmitting;
    },
    get webLlmCancelSubmitting() {
      return webLlmCancelSubmitting;
    },
    get webLlmRefreshSubmitting() {
      return webLlmRefreshSubmitting;
    },
    cancelWebLlmLoad,
    handleRuntimeAction,
    handleWebLlmModelAction,
    handleWebLlmModelSelect,
    handleWebLlmStatusRefresh,
    isSelectedWebLlmModel,
    selectLocalServerModel,
    updateFallbackField,
  };
}

export type ProviderDetailRuntimeController = ReturnType<
  typeof createProviderDetailRuntimeController
>;

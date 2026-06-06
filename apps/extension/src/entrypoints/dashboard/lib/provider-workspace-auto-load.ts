import type { ProviderWorkspaceConfigItemModel } from "./settings-page-model";

export function shouldAutoInitializeWasmNmtProvider(
  item: ProviderWorkspaceConfigItemModel | null,
  busy: boolean,
): boolean {
  if (busy) {
    return false;
  }

  const provider = item?.translationProvider;
  const modelLoad = provider?.wasmNmtModelLoad;
  const loadPolicy = provider?.loadPolicy ?? "on-select";

  return (
    provider?.id === "wasm-nmt" &&
    loadPolicy === "on-select" &&
    modelLoad?.action === "initialize" &&
    !modelLoad.busy &&
    !modelLoad.ready
  );
}

export function getWasmNmtAutoInitializeKey(
  item: ProviderWorkspaceConfigItemModel | null,
  busy: boolean,
): string {
  if (!shouldAutoInitializeWasmNmtProvider(item, busy)) {
    return "";
  }

  const modelLoad = item?.translationProvider?.wasmNmtModelLoad;

  return `${item?.providerId ?? "wasm-nmt"}:${modelLoad?.pairLabel ?? ""}:${
    modelLoad?.status ?? "pending"
  }`;
}

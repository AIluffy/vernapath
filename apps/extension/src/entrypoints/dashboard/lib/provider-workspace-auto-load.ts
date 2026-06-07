import type { ProviderWorkspaceConfigItemModel } from "./settings-page-model";

export function shouldAutoLoadWasmNmtProvider(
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

export function getWasmNmtAutoLoadKey(
  item: ProviderWorkspaceConfigItemModel | null,
  busy: boolean,
): string {
  if (!shouldAutoLoadWasmNmtProvider(item, busy)) {
    return "";
  }

  const modelLoad = item?.translationProvider?.wasmNmtModelLoad;

  return `${item?.providerId ?? "wasm-nmt"}:${modelLoad?.pairLabel ?? ""}:${
    modelLoad?.status ?? "pending"
  }`;
}

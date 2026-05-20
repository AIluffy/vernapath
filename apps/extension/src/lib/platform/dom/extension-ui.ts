export const EXTENSION_UI_ROOT_SELECTOR = "page-language-switcher-root";

export function isInsideExtensionUi(element: Element): boolean {
  if (element.closest(EXTENSION_UI_ROOT_SELECTOR)) {
    return true;
  }

  const root = element.getRootNode();
  if (typeof ShadowRoot === "undefined" || !(root instanceof ShadowRoot)) {
    return false;
  }

  const host = root.host;
  return (
    host.matches(EXTENSION_UI_ROOT_SELECTOR) || Boolean(host.closest(EXTENSION_UI_ROOT_SELECTOR))
  );
}

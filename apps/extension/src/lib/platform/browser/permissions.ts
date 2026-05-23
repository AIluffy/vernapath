import { reportSuppressedError } from "~/lib/support/shared/errors";

export interface PermissionStatusSummary {
  hasStorage: boolean;
  hasActiveTab: boolean;
  hasTabs: boolean;
  hasScripting: boolean;
  hasHostAccess: boolean;
  missingPermissions: string[];
  missingOrigins: string[];
  injectable: boolean;
  blockedReason?: string;
}

function isInjectableUrl(url?: string): boolean {
  if (!url) {
    return false;
  }

  return /^(https?:|file:)/.test(url);
}

export async function hasHostAccess(origin = "<all_urls>"): Promise<boolean> {
  return browser.permissions.contains({
    origins: [origin],
  });
}

export async function getPermissionStatusSummary(url?: string): Promise<PermissionStatusSummary> {
  const permissions = await browser.permissions.getAll();
  const permissionSet = new Set(permissions.permissions ?? []);
  const originSet = new Set(permissions.origins ?? []);
  const injectable = isInjectableUrl(url);

  let normalizedOrigin: string | null = null;
  try {
    normalizedOrigin = url ? new URL(url).origin : null;
  } catch (error: unknown) {
    reportSuppressedError("permissions", "Failed to normalize permission URL origin.", error, {
      url,
    });
    normalizedOrigin = null;
  }

  const summary: PermissionStatusSummary = {
    hasStorage: permissionSet.has("storage"),
    hasActiveTab: permissionSet.has("activeTab"),
    hasTabs: permissionSet.has("tabs"),
    hasScripting: permissionSet.has("scripting"),
    hasHostAccess:
      originSet.has("<all_urls>") ||
      (normalizedOrigin ? originSet.has(normalizedOrigin + "/*") : false),
    missingPermissions: [],
    missingOrigins: [],
    injectable,
  };

  if (!summary.hasStorage) {
    summary.missingPermissions.push("storage");
  }
  if (!summary.hasActiveTab) {
    summary.missingPermissions.push("activeTab");
  }
  if (!summary.hasTabs) {
    summary.missingPermissions.push("tabs");
  }
  if (!summary.hasHostAccess) {
    summary.missingOrigins.push(normalizedOrigin ?? "<all_urls>");
  }
  if (!injectable) {
    summary.blockedReason =
      "The current page is not injectable because its protocol is restricted.";
  } else if (summary.missingPermissions.length > 0 || summary.missingOrigins.length > 0) {
    summary.blockedReason = "The extension is missing required permissions for this page.";
  }

  return summary;
}

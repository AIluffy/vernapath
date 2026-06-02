const MAX_REPORTED_SUPPRESSED_ERROR_KEYS = 200;
const reportedSuppressedErrorKeys = new Set<string>();

function normalizeErrorFingerprint(error: unknown): string {
  if (error instanceof Error) {
    return `${error.name}:${error.message}`;
  }

  if (typeof error === "string") {
    return error;
  }

  try {
    return JSON.stringify(error);
  } catch {
    return String(error);
  }
}

function normalizeContextFingerprint(context?: Record<string, unknown>): string {
  if (!context) {
    return "";
  }

  return Object.keys(context)
    .sort()
    .map((key) => `${key}:${String(context[key])}`)
    .join("|");
}

function createSuppressedErrorFingerprint(
  sourceModule: string,
  message: string,
  error: unknown,
  context?: Record<string, unknown>,
): string {
  return [
    sourceModule,
    message,
    normalizeContextFingerprint(context),
    normalizeErrorFingerprint(error),
  ].join("\n");
}

function rememberSuppressedErrorFingerprint(fingerprint: string): boolean {
  if (reportedSuppressedErrorKeys.has(fingerprint)) {
    return false;
  }

  reportedSuppressedErrorKeys.add(fingerprint);
  if (reportedSuppressedErrorKeys.size > MAX_REPORTED_SUPPRESSED_ERROR_KEYS) {
    const oldestFingerprint = reportedSuppressedErrorKeys.values().next().value;
    if (oldestFingerprint) {
      reportedSuppressedErrorKeys.delete(oldestFingerprint);
    }
  }

  return true;
}

export function reportSuppressedError(
  sourceModule: string,
  message: string,
  error: unknown,
  context?: Record<string, unknown>,
): void {
  if (context) {
    console.error(`[${sourceModule}] ${message}`, { ...context, error });
    return;
  }

  console.error(`[${sourceModule}] ${message}`, error);
}

export function reportSuppressedErrorOnce(
  sourceModule: string,
  message: string,
  error: unknown,
  context?: Record<string, unknown>,
): void {
  const fingerprint = createSuppressedErrorFingerprint(sourceModule, message, error, context);
  if (!rememberSuppressedErrorFingerprint(fingerprint)) {
    return;
  }

  reportSuppressedError(sourceModule, message, error, context);
}

export type ExtensionErrorKind =
  | "detector"
  | "switcher"
  | "provider"
  | "cache"
  | "messaging"
  | "offscreen"
  | "runtime";

export interface SerializedExtensionError {
  kind: ExtensionErrorKind;
  code: string;
  message: string;
  sourceModule: string;
  context?: Record<string, unknown>;
}

export class ExtensionError extends Error {
  kind: ExtensionErrorKind;
  code: string;
  sourceModule: string;
  context?: Record<string, unknown>;

  constructor(input: SerializedExtensionError) {
    super(input.message);
    this.name = "ExtensionError";
    this.kind = input.kind;
    this.code = input.code;
    this.sourceModule = input.sourceModule;
    this.context = input.context;
  }

  toJSON(): SerializedExtensionError {
    return {
      kind: this.kind,
      code: this.code,
      message: this.message,
      sourceModule: this.sourceModule,
      context: this.context,
    };
  }
}

export function createExtensionError(input: SerializedExtensionError): ExtensionError {
  return new ExtensionError(input);
}

export function toExtensionError(
  error: unknown,
  fallback: SerializedExtensionError,
): ExtensionError {
  if (error instanceof ExtensionError) {
    return error;
  }

  if (error instanceof Error) {
    return new ExtensionError({
      ...fallback,
      message: error.message,
    });
  }

  return new ExtensionError(fallback);
}

export function toErrorSummary(
  error: unknown,
  fallback: SerializedExtensionError,
): SerializedExtensionError {
  return toExtensionError(error, fallback).toJSON();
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
